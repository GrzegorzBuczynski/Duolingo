package com.mojelingo.content.dto;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * cardCount liczony przy starcie z pliku talii (w course.json go nie ma).
 * parts - tylko kolektor: ID talii-podgrup, z ktorych sklada sie jego talia.
 */
public record DeckSummary(
        String id,
        String title,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) String file,
        Integer cardCount,
        @JsonInclude(JsonInclude.Include.NON_NULL) List<String> parts) {

    public DeckSummary(String id, String title, String file, Integer cardCount) {
        this(id, title, file, cardCount, null);
    }
}
