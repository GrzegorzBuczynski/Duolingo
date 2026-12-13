package com.mojelingo.flashcards;

import java.util.ArrayList;
import java.util.List;

/**
 * System Leitnera oparty o czestotliwosc: 4 kontenery, bez dat.
 * Przebieg r obejmuje K1 zawsze, K2 co 2 przebiegi, K3 co 4, K4 co 8
 * (kontener n+1 po dwukrotnym przerobieniu kontenera n). Kolejnosc w przebiegu: K1, K2, K3, K4.
 * Pomylka -> K1, trafienie -> kontener wyzej (w K4 zostaje). K1 ma pojemnosc - na starcie
 * przebiegu dopelniany nowymi kartami; pozostale kontenery bez limitu.
 * Karty wyrzucone z nauki nie sa kontenerem - to flaga excluded na stanie karty.
 */
public final class BoxPolicy {

    public static final int BOXES = 4;
    public static final int DEFAULT_CAPACITY = 20;
    public static final int MAX_CAPACITY = 100;

    private BoxPolicy() {
    }

    public static int nextBox(int box, boolean known) {
        return known ? Math.min(BOXES, box + 1) : 1;
    }

    /** Kontener b jest w przebiegu r, gdy r dzieli sie przez 2^(b-1). */
    public static boolean isDue(int box, int round) {
        return round % (1 << (box - 1)) == 0;
    }

    public static List<Integer> dueBoxes(int round) {
        List<Integer> boxes = new ArrayList<>();
        for (int box = 1; box <= BOXES; box++) {
            if (isDue(box, round)) {
                boxes.add(box);
            }
        }
        return boxes;
    }

    public static int clampCapacity(int capacity) {
        return Math.max(1, Math.min(capacity, MAX_CAPACITY));
    }
}
