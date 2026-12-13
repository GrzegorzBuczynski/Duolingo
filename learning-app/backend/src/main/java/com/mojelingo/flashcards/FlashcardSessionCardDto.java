package com.mojelingo.flashcards;

/** box = 0 dla karty nowej (jeszcze bez stanu); audioFront/audioBack - adresy nagran albo null. */
public record FlashcardSessionCardDto(
        String cardId,
        String front,
        String back,
        int box,
        String audioFront,
        String audioBack) {
}
