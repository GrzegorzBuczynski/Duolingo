package com.mojelingo.flashcards;

import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Sciezka postepu - wlasne kontenery i przebiegi. CARDS: fiszki i pary (wspolne), TYPE: wpisywanie.
 * W API male litery (?track=type), w bazie nazwa enuma.
 */
public enum Track {
    CARDS, TYPE;

    static Track of(String value) {
        try {
            return valueOf(value.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nieznana sciezka postepu: " + value);
        }
    }
}
