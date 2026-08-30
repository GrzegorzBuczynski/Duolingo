package com.mojelingo.progress;

public record SaveProgressRequest(
        String courseId,
        String lessonId,
        boolean completed,
        int accuracy) {
}
