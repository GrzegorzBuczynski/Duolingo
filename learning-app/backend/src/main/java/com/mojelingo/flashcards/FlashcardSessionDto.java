package com.mojelingo.flashcards;

import java.util.List;

/** Pozostale karty biezacego przebiegu (kontenerami rosnaco) i kontenery, ktore obejmuje. */
public record FlashcardSessionDto(
        int round,
        List<Integer> boxes,
        List<FlashcardSessionCardDto> cards) {
}
