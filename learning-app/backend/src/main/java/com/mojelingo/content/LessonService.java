package com.mojelingo.content;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.LessonSummary;

@Service
public class LessonService {

    private final ContentService contentService;
    private final JsonLoader jsonLoader;

    public LessonService(ContentService contentService, JsonLoader jsonLoader) {
        this.contentService = contentService;
        this.jsonLoader = jsonLoader;
    }

    public LessonDto getLesson(String courseId, String lessonId) {
        LessonSummary summary = contentService.findCourse(courseId).findLesson(lessonId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lekcja nie istnieje"));
        return jsonLoader.read(ContentService.path(courseId, summary.file()), LessonDto.class);
    }
}
