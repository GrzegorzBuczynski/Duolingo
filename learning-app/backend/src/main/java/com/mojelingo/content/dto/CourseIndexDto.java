package com.mojelingo.content.dto;

import java.util.List;

/** content/index.json - kolejnosc kursow; kazdy kurs to katalog content/{id}/ z course.json. */
public record CourseIndexDto(List<String> courses) {
}
