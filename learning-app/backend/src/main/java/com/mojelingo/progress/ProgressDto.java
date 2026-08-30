package com.mojelingo.progress;

public record ProgressDto(
        String courseId,
        String lessonId,
        boolean completed,
        int accuracy) {
}
