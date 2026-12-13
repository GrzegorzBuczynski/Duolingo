package com.mojelingo.content.dto;

import java.util.List;

/** Dzial sciezki nauki - grupa lekcji wyswietlana razem w zakladce Sciezka. */
public record UnitDto(
        String id,
        String title,
        List<LessonSummary> lessons) {
}
