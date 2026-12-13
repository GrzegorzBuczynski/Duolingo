package com.mojelingo.content.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * Opowiesc na liscie kursu; sentenceCount i level (poziom z pliku opowiesci) ustawiane przy starcie
 * (w course.json ich nie ma). Lista kursu jest posortowana po poziomie.
 */
public record StorySummary(
        String id,
        String title,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) String file,
        Integer sentenceCount,
        @JsonInclude(JsonInclude.Include.NON_NULL) String level) {
}
