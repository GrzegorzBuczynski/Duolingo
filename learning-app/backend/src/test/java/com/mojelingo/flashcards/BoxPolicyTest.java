package com.mojelingo.flashcards;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.Test;

class BoxPolicyTest {

    @Test
    void knownMovesUpToLastBox() {
        assertEquals(2, BoxPolicy.nextBox(1, true));
        assertEquals(4, BoxPolicy.nextBox(3, true));
        // ostatni kontener zostaje
        assertEquals(4, BoxPolicy.nextBox(4, true));
    }

    @Test
    void mistakeResetsToFirstBox() {
        assertEquals(1, BoxPolicy.nextBox(3, false));
        assertEquals(1, BoxPolicy.nextBox(1, false));
    }

    @Test
    void nextBoxAfterTwoRoundsOfPrevious() {
        assertEquals(List.of(1), BoxPolicy.dueBoxes(1));
        assertEquals(List.of(1, 2), BoxPolicy.dueBoxes(2));
        assertEquals(List.of(1), BoxPolicy.dueBoxes(3));
        assertEquals(List.of(1, 2, 3), BoxPolicy.dueBoxes(4));
        assertEquals(List.of(1, 2), BoxPolicy.dueBoxes(6));
        assertEquals(List.of(1, 2, 3, 4), BoxPolicy.dueBoxes(8));
        assertEquals(List.of(1, 2, 3, 4), BoxPolicy.dueBoxes(16));
    }

    @Test
    void isDueByPowerOfTwo() {
        assertTrue(BoxPolicy.isDue(2, 2));
        assertFalse(BoxPolicy.isDue(2, 3));
        assertTrue(BoxPolicy.isDue(4, 8));
        assertFalse(BoxPolicy.isDue(4, 12));
    }

    @Test
    void capacityClamped() {
        assertEquals(1, BoxPolicy.clampCapacity(0));
        assertEquals(20, BoxPolicy.clampCapacity(20));
        assertEquals(100, BoxPolicy.clampCapacity(1000));
    }
}
