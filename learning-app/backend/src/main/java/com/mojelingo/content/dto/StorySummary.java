package com.mojelingo.content.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

/** Opowiesc na liscie kursu; sentenceCount liczony przy starcie z pliku (w course.json go nie ma). */
public record StorySummary(
        String id,
        String title,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) String file,
        Integer sentenceCount) {
}
