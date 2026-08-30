package com.mojelingo.content.dto;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;

public record QuestionDto(
        String type,
        String question,
        List<String> options,
        JsonNode correct,
        List<String> blocks,
        List<List<String>> pairs,
        String word,
        @JsonProperty("correct_order") List<String> correctOrder) {
}
