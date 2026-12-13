package com.mojelingo.flashcards;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * boxes: kontener 1-4 -> liczba kart (bez wyrzuconych); K1 razem z kartami, ktore wejda do niego na starcie
 * najblizszego przebiegu (refill) - te nie sa liczone w newCards.
 * round/roundBoxes/remaining: przebieg, ktory pokaze najblizsza sesja, i ile kart w nim zostalo.
 */
public record FlashcardStatsDto(
        int total,
        int newCards,
        Map<Integer, Integer> boxes,
        int refill,
        int excluded,
        int round,
        List<Integer> roundBoxes,
        int remaining,
        Instant lastReviewedAt) {
}
