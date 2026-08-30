package com.mojelingo.flashcards;

public record FlashcardAnswerRequest(
        String cardId,
        boolean known) {
}
