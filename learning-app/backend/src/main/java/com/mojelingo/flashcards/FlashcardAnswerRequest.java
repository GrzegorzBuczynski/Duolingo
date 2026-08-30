package com.mojelingo.flashcards;

public record FlashcardAnswerRequest(
        int cardIndex,
        boolean known) {
}
