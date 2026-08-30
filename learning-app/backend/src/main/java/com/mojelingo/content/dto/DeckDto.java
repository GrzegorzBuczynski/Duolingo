package com.mojelingo.content.dto;

import java.util.List;

public record DeckDto(
        String deckTitle,
        String frontLang,
        String backLang,
        List<CardDto> cards) {
}
