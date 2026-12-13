package com.mojelingo.content.dto;

import java.util.List;

/**
 * Poziomy zaawansowania (CEFR) - kolejnosc trudnosci opowiesci i kolektorow slow (jak tools/level-list.js).
 * Podpoziomy (B1.1, B2.1, B2.2) to nadwyzka slow poziomu ponad ok. 1000.
 */
public final class Levels {

    public static final List<String> ORDER = List.of("A1", "A2", "B1", "B1.1", "B2", "B2.1", "B2.2", "C1", "C2");

    private Levels() {
    }

    /** Pozycja poziomu; brak albo nieznany poziom - na koncu. */
    public static int rank(String level) {
        int i = level == null ? -1 : ORDER.indexOf(level);
        return i < 0 ? ORDER.size() : i;
    }
}
