package com.mojelingo.content.dto;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Dzial sciezki nauki - grupa lekcji wyswietlana razem w zakladce Sciezka. level - poziom (A1...C2) do filtra
 * poziomow na Sciezce; dzialy z plikow podaja go w course.json, generowane (LevelPath) - z kolektora.
 */
public record UnitDto(
        String id,
        String title,
        @JsonInclude(JsonInclude.Include.NON_NULL) String level,
        List<LessonSummary> lessons) {
}
