package com.mojelingo.flashcards;

public record FlashcardSessionCardDto(
        int cardIndex,
        String pl,
        String en,
        int box) {
}
