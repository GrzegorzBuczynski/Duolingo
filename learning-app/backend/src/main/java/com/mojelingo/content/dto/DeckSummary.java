package com.mojelingo.content.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record DeckSummary(
        String id,
        String title,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) String file) {
}
