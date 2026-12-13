package com.mojelingo.content.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * Pozycja sciezki: lekcja z pliku (file), lekcja generowana z kart (file == null, LevelPath)
 * albo opowiesc (kind = "story", id = ID opowiesci).
 */
public record LessonSummary(
        String id,
        String title,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) String file,
        @JsonInclude(JsonInclude.Include.NON_NULL) String kind) {
}
