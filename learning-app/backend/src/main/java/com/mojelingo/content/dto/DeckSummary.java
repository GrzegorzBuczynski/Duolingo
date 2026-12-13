package com.mojelingo.content.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

/** cardCount liczony przy starcie z pliku talii (w course.json go nie ma). */
public record DeckSummary(
        String id,
        String title,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) String file,
        Integer cardCount) {
}
