package com.mojelingo.user;

import java.util.List;

/** startedCourses: kursy, w ktorych uzytkownik ma jakikolwiek postep (fiszki albo lekcje). */
public record UserMeDto(
        String username,
        String lastCourseId,
        List<String> startedCourses) {
}
