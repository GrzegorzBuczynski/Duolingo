package com.mojelingo.content.dto;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;

/**
 * Pytanie lekcji (z pliku albo generowane z kart - LevelPath). prompt - naglowek nad pytaniem (np. "Przetlumacz");
 * audio/lang - nagranie i jezyk slowa w pytaniu "listening" (bez audio frontend czyta word glosem przegladarki).
 */
public record QuestionDto(
        String type,
        String question,
        List<String> options,
        JsonNode correct,
        List<String> blocks,
        List<List<String>> pairs,
        String word,
        @JsonProperty("correct_order") List<String> correctOrder,
        @JsonInclude(JsonInclude.Include.NON_NULL) String prompt,
        @JsonInclude(JsonInclude.Include.NON_NULL) String audio,
        @JsonInclude(JsonInclude.Include.NON_NULL) String lang) {
}
