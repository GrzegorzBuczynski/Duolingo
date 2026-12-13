package com.mojelingo.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.user.User;

/**
 * Jednorazowe kody zaproszen do rejestracji. Kod: 12 znakow z alfabetu bez mylacych sie znakow (bez 0/O, 1/I/L),
 * zapis XXXX-XXXX-XXXX (~59 bitow losowosci, SecureRandom). W bazie tylko SHA-256 kodu - jawny kod widzi
 * wlasciciel raz, przy tworzeniu. Wpisany kod: wielkosc liter, spacje i minusy bez znaczenia.
 * Wymog kodu przy rejestracji wlacza i wylacza wlasciciel (app_settings "invite_required"); dopoki go nie ustawi -
 * wartosc z app.auth.invite-required (domyslnie wylaczony).
 */
@Service
public class InviteService {

    static final String ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    static final int LENGTH = 12;
    static final int MAX_BATCH = 50;
    static final int MAX_DAYS = 365;
    static final int MAX_NOTE = 100;
    static final String REQUIRED_KEY = "invite_required";

    public record InviteDto(Long id, String hint, String note, Instant createdAt, Instant expiresAt,
            String status, String usedBy, Instant usedAt) {
    }

    private final InviteCodeRepository repository;
    private final AppSettingRepository settings;
    private final Clock clock;
    private final boolean requiredByDefault;
    private final SecureRandom random = new SecureRandom();

    public InviteService(InviteCodeRepository repository, AppSettingRepository settings, Clock clock,
            @Value("${app.auth.invite-required:false}") boolean requiredByDefault) {
        this.repository = repository;
        this.settings = settings;
        this.clock = clock;
        this.requiredByDefault = requiredByDefault;
    }

    /** Czy nowe konta wymagaja kodu (przelacznik wlasciciela). */
    @Transactional(readOnly = true)
    public boolean required() {
        return settings.findById(REQUIRED_KEY).map(s -> "true".equals(s.getValue())).orElse(requiredByDefault);
    }

    @Transactional
    public void setRequired(boolean required) {
        String value = Boolean.toString(required);
        settings.findById(REQUIRED_KEY).ifPresentOrElse(
                s -> s.set(value, clock.instant()),
                () -> settings.save(new AppSetting(REQUIRED_KEY, value, clock.instant())));
    }

    /** Nowe kody (jawne - tylko w tej odpowiedzi). days == null - bez terminu waznosci. */
    @Transactional
    public List<String> generate(User owner, int count, Integer days, String note) {
        if (count < 1 || count > MAX_BATCH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Liczba kodów: 1–" + MAX_BATCH);
        }
        if (days != null && (days < 1 || days > MAX_DAYS)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ważność: 1–" + MAX_DAYS + " dni");
        }
        String cleanNote = note == null || note.isBlank() ? null : note.strip();
        if (cleanNote != null && cleanNote.length() > MAX_NOTE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Notatka: maks. " + MAX_NOTE + " znaków");
        }
        Instant now = clock.instant();
        Instant expires = days == null ? null : now.plus(Duration.ofDays(days));
        List<String> codes = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            String raw = randomCode();
            repository.save(new InviteCode(hash(raw), raw.substring(0, 4), cleanNote, owner, now, expires));
            codes.add(format(raw));
        }
        return codes;
    }

    @Transactional(readOnly = true)
    public List<InviteDto> list() {
        Instant now = clock.instant();
        return repository.findAllByOrderByCreatedAtDesc().stream()
                .map(c -> new InviteDto(c.getId(), c.getHint(), c.getNote(), c.getCreatedAt(), c.getExpiresAt(),
                        status(c, now), c.getUsedBy() == null ? null : c.getUsedBy().getUsername(), c.getUsedAt()))
                .toList();
    }

    /** Uniewaznienie niewykorzystanego kodu. */
    @Transactional
    public void revoke(long id) {
        InviteCode code = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Nie ma takiego kodu"));
        if (code.getUsedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Kod został już wykorzystany");
        }
        if (code.getRevokedAt() == null) {
            code.revoke(clock.instant());
        }
    }

    /**
     * Zuzywa kod dla nowego konta (w transakcji rejestracji - przy bledzie dalej konto nie powstaje).
     * false - kod nieprawidlowy, wykorzystany, uniewazniony albo wygasly.
     */
    @Transactional
    public boolean consume(String code, User user) {
        String raw = normalize(code);
        return raw != null && repository.consume(hash(raw), user, clock.instant()) == 1;
    }

    static String status(InviteCode c, Instant now) {
        if (c.getUsedAt() != null) {
            return "used";
        }
        if (c.getRevokedAt() != null) {
            return "revoked";
        }
        if (c.getExpiresAt() != null && !c.getExpiresAt().isAfter(now)) {
            return "expired";
        }
        return "active";
    }

    /** Kod bez separatorow, wielkimi literami; null gdy nie moze byc kodem (dlugosc, znaki spoza alfabetu). */
    static String normalize(String code) {
        if (code == null) {
            return null;
        }
        String raw = code.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
        if (raw.length() != LENGTH || !raw.chars().allMatch(ch -> ALPHABET.indexOf(ch) >= 0)) {
            return null;
        }
        return raw;
    }

    static String format(String raw) {
        return raw.substring(0, 4) + "-" + raw.substring(4, 8) + "-" + raw.substring(8);
    }

    static String hash(String raw) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.US_ASCII));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private String randomCode() {
        StringBuilder sb = new StringBuilder(LENGTH);
        for (int i = 0; i < LENGTH; i++) {
            sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return sb.toString();
    }
}
