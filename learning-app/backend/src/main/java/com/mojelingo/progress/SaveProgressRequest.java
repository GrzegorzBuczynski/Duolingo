package com.mojelingo.progress;

/** restored - wpis z pliku z kopia postepu: nie liczy sie jako dzisiejsza nauka (pasmo). */
public record SaveProgressRequest(
        String courseId,
        String lessonId,
        boolean completed,
        int accuracy,
        boolean restored) {
}
