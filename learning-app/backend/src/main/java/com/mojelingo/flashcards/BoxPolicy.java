package com.mojelingo.flashcards;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Zasady systemu Leitnera: listy 1-4 to nauka, lista 5 = "umiem".
 * Znana -> wyzej (max 5), nieznana -> lista 1.
 */
public final class BoxPolicy {

    public static final int BOXES = 5;
    public static final int LEARNING_BOXES = 4;

    private BoxPolicy() {
    }

    public static int promote(int box, boolean known) {
        if (!known) {
            return 1;
        }
        return Math.min(BOXES, box + 1);
    }

    public static Map<Integer, Integer> boxByIndex(List<FlashcardState> states) {
        Map<Integer, Integer> map = new HashMap<>();
        states.forEach(s -> map.put(s.getCardIndex(), s.getBox()));
        return map;
    }
}
