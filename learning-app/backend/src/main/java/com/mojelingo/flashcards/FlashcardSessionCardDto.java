package com.mojelingo.flashcards;

public record FlashcardSessionCardDto(
        String cardId,
        String front,
        String back,
        int box) {
}
