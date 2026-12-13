package com.mojelingo.flashcards;

public record FlashcardAnswerDto(
        String cardId,
        int box,
        boolean excluded) {

    static FlashcardAnswerDto of(FlashcardState s) {
        return new FlashcardAnswerDto(s.getCardId(), s.getBox(), s.isExcluded());
    }
}
