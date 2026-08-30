package com.mojelingo.flashcards;

import java.util.Map;

public record FlashcardStatsDto(
        long total,
        Map<Integer, Long> boxes) {
}
