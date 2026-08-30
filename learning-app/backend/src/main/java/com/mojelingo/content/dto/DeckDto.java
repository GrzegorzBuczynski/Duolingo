package com.mojelingo.content.dto;

import java.util.List;

public record DeckDto(
        String deckTitle,
        List<CardDto> cards) {
}
