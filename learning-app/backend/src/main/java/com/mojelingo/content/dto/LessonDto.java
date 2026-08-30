package com.mojelingo.content.dto;

import java.util.List;

public record LessonDto(
        String lessonTitle,
        List<QuestionDto> questions) {
}
