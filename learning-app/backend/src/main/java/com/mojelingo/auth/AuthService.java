package com.mojelingo.auth;

import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.user.Role;
import com.mojelingo.user.User;
import com.mojelingo.user.UserRepository;

/**
 * Rejestracja kont. Konto "demo" (sprzed logowania, bez hasla) trzyma postep wlasciciela - pierwsza rejestracja
 * moze je przejac (zmiana nazwy + haslo, rola OWNER), zamiast zakladac puste konto. Na czystej instalacji
 * (zadnego konta) wlascicielem zostaje pierwsze zalozone konto. Gdy wlasciciel wlaczy wymog kodow
 * (InviteService.required), kazde inne nowe konto potrzebuje jednorazowego kodu zaproszenia, zuzywanego
 * w tej samej transakcji co zapis konta.
 */
@Service
public class AuthService {

    static final String DEMO_USERNAME = "demo";
    private static final Pattern USERNAME = Pattern.compile("[A-Za-z0-9._-]{3,32}");
    static final int MIN_PASSWORD = 8;
    static final int MAX_PASSWORD_BYTES = 72; // limit BCrypt

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final InviteService inviteService;
    private final boolean registrationOpen;
    private final boolean claimDemo;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, InviteService inviteService,
            @Value("${app.auth.registration-open:true}") boolean registrationOpen,
            @Value("${app.auth.claim-demo:true}") boolean claimDemo) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.inviteService = inviteService;
        this.registrationOpen = registrationOpen;
        this.claimDemo = claimDemo;
    }

    public boolean registrationOpen() {
        return registrationOpen;
    }

    /** Czy zwykla rejestracja wymaga kodu (pierwsze konto czystej instalacji - nie). */
    public boolean inviteRequired() {
        return inviteService.required() && userRepository.count() > 0;
    }

    /** Konto demo istnieje, nie ma hasla i przejmowanie jest wlaczone. */
    public boolean demoClaimable() {
        return claimDemo && claimableDemo().isPresent();
    }

    /** Nowe konto (z kodem zaproszenia inviteCode) albo przejete demo (takeDemo); zwraca zapisane konto. */
    @Transactional
    public User register(String username, String password, boolean takeDemo, String inviteCode) {
        String name = username == null ? "" : username.trim();
        if (!USERNAME.matcher(name).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Nazwa: 3–32 znaki, litery, cyfry, kropka, podkreślnik lub minus");
        }
        validatePassword(password);
        Optional<User> demo = takeDemo && claimDemo ? claimableDemo() : Optional.empty();
        if (!registrationOpen && demo.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Rejestracja jest wyłączona");
        }
        // zajeta nazwa - chyba ze to samo konto demo, ktore wlasnie przejmujemy (moze zostac "demo")
        if (userRepository.findByUsername(name).filter(u -> demo.map(d -> !sameAccount(u, d)).orElse(true))
                .isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ta nazwa jest zajęta");
        }
        // wlasciciel: kto przejmuje konto demo, a na czystej instalacji (brak kont) - pierwsze konto
        boolean owner = demo.isPresent() || userRepository.count() == 0;
        boolean needsInvite = !owner && inviteService.required();
        if (needsInvite && (inviteCode == null || inviteCode.isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Podaj kod zaproszenia");
        }
        User user = demo.orElseGet(User::new);
        user.setUsername(name);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(owner ? Role.OWNER : Role.USER);
        User saved = userRepository.save(user);
        // kod zuzywany po zapisie konta (used_by); zly kod -> wyjatek -> wycofanie calej transakcji, konta nie ma
        if (needsInvite && !inviteService.consume(inviteCode, saved)) {
            throw new InvalidInviteException();
        }
        return saved;
    }

    /** Zmiana hasla zalogowanego konta - wymaga dotychczasowego (przejeta, otwarta sesja to za malo). */
    @Transactional
    public void changePassword(User user, String currentPassword, String newPassword) {
        if (currentPassword == null || user.getPasswordHash() == null
                || !passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new WrongPasswordException();
        }
        validatePassword(newPassword);
        if (newPassword.equals(currentPassword)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nowe hasło jest takie samo jak obecne");
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    /** Zle obecne haslo (liczone do blokady prob); 400, bo 401 oznacza dla frontendu wygasla sesje. */
    public static class WrongPasswordException extends ResponseStatusException {
        public WrongPasswordException() {
            super(HttpStatus.BAD_REQUEST, "Obecne hasło jest nieprawidłowe");
        }
    }

    /** Kod zaproszenia nieprawidlowy, wykorzystany, uniewazniony albo wygasly (liczone do blokady prob). */
    public static class InvalidInviteException extends ResponseStatusException {
        public InvalidInviteException() {
            super(HttpStatus.BAD_REQUEST, "Nieprawidłowy, wykorzystany albo wygasły kod zaproszenia");
        }
    }

    private static boolean sameAccount(User a, User b) {
        return a == b || (a.getId() != null && a.getId().equals(b.getId()));
    }

    private Optional<User> claimableDemo() {
        return userRepository.findByUsername(DEMO_USERNAME).filter(u -> u.getPasswordHash() == null);
    }

    private static void validatePassword(String password) {
        if (password == null || password.length() < MIN_PASSWORD) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hasło musi mieć co najmniej " + MIN_PASSWORD + " znaków");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hasło jest za długie");
        }
    }
}
