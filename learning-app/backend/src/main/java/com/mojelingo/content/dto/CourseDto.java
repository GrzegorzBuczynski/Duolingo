package com.mojelingo.content.dto;

import java.util.List;

public record CourseDto(
        String id,
        String name,
        String icon,
        List<LessonSummary> lessons,
        List<DeckSummary> decks) {
}
