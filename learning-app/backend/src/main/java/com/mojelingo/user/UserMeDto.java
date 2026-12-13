package com.mojelingo.user;

import java.util.List;

/**
 * startedCourses: kursy, w ktorych uzytkownik ma jakikolwiek postep (fiszki albo lekcje);
 * role: OWNER / USER (np. strona kodow zaproszen tylko dla wlasciciela).
 */
public record UserMeDto(
        String username,
        String lastCourseId,
        List<String> startedCourses,
        Role role) {
}
