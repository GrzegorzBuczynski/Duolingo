package com.mojelingo.feedback;

import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.JsonNode;
import com.mojelingo.user.User;

/** Bufor uwag konta: jedna notatka z Profilu i zgloszenia bledow z zadan, z limitami. */
@Service
public class FeedbackService {

    static final int MAX_NOTE = 400;
    static final int MAX_REPORT_TEXT = 100;
    static final int MAX_CONTEXT = 6000;
    static final int MAX_TARGET = 200;
    static final int MAX_OPEN_REPORTS = 30; // bufor konta
    static final int MAX_ALL_OPEN_REPORTS = 1000; // bufor calej aplikacji
    static final Map<String, Integer> MAX_PER_DAY = Map.of("low", 2, "normal", 10, "high", 30); // wedlug zaufania konta
    static final int OWNER_LIST = 500;
    private static final Set<String> REPORT_KINDS = Set.of("ui", "audio", "typo", "other");

    /** Widok uzytkownika: tekst otwartej notatki i wlasne nierozpatrzone zgloszenia. */
    public record MyFeedback(String note, List<FeedbackDto> reports) {
    }

    private final FeedbackRepository repository;

    public FeedbackService(FeedbackRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public MyFeedback mine(User user) {
        List<FeedbackDto> open = repository.findOpenOf(user.getId());
        String note = open.stream().filter(f -> f.kind().equals("note")).map(FeedbackDto::text).findFirst().orElse("");
        return new MyFeedback(note, open.stream().filter(f -> !f.kind().equals("note")).toList());
    }

    /** Pusty tekst usuwa notatke. */
    @Transactional
    public void saveNote(User user, String text) {
        String note = clean(text, MAX_NOTE);
        if (note.isEmpty()) {
            repository.deleteOpenNote(user.getId());
        } else {
            repository.saveNote(user.getId(), note);
        }
    }

    @Transactional
    public void report(User user, String kind, String text, JsonNode context, String target) {
        if (kind == null || !REPORT_KINDS.contains(kind)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Wybierz rodzaj błędu");
        }
        String note = clean(text, MAX_REPORT_TEXT);
        if (kind.equals("other") && note.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Opisz, co jest nie tak");
        }
        if (context != null && !context.isNull() && !context.isObject()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nieprawidłowe miejsce zgłoszenia");
        }
        String place = context == null || context.isNull() ? "{}" : context.toString();
        if (place.length() > MAX_CONTEXT) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Za duże zgłoszenie");
        }
        String subject = target == null || target.isBlank() ? null : clean(target, MAX_TARGET);
        repository.lockAccount(user.getId());
        requireRoom(repository.limitsOf(user.getId()));
        repository.addReport(user.getId(), kind, note, place, subject);
    }

    private static void requireRoom(FeedbackRepository.Limits limits) {
        if (limits.ownOpen() >= MAX_OPEN_REPORTS) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Masz już " + MAX_OPEN_REPORTS + " zgłoszeń czekających na sprawdzenie");
        }
        if (limits.ownDay() >= MAX_PER_DAY.get(limits.trust())) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Dzisiejszy limit zgłoszeń wykorzystany. Spróbuj jutro");
        }
        if (limits.allOpen() >= MAX_ALL_OPEN_REPORTS) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Mamy teraz dużo zgłoszeń do sprawdzenia. Spróbuj za kilka dni");
        }
    }

    @Transactional
    public void withdraw(User user, long id) {
        requireFound(repository.deleteOpenReport(user.getId(), id));
    }

    @Transactional(readOnly = true)
    public List<FeedbackDto> all() {
        return repository.findAll(OWNER_LIST);
    }

    @Transactional
    public void markDone(long id) {
        requireFound(repository.close(id, "fixed"));
    }

    /** Zgloszenie niesluszne - obniza zaufanie konta (mniejszy limit dzienny, bez automatycznych napraw). */
    @Transactional
    public void reject(long id) {
        requireFound(repository.close(id, "rejected"));
    }

    @Transactional
    public void delete(long id) {
        requireFound(repository.delete(id));
    }

    private static void requireFound(int rows) {
        if (rows == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Nie ma takiego zgłoszenia");
        }
    }

    private static String clean(String text, int max) {
        String value = text == null ? "" : text.replace("\u0000", "").strip();
        if (value.length() > max) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tekst może mieć najwyżej " + max + " znaków");
        }
        return value;
    }
}
