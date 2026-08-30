package com.mojelingo.content;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.LessonSummary;

@Service
public class LessonService {

    private static final String CONTENT_DIR = "/content/";

    private final ContentService contentService;
    private final JsonLoader jsonLoader;

    public LessonService(ContentService contentService, JsonLoader jsonLoader) {
        this.contentService = contentService;
        this.jsonLoader = jsonLoader;
    }

    public LessonDto getLesson(String courseId, String lessonId) {
        CourseDto course = contentService.findCourse(courseId);
        LessonSummary summary = course.lessons().stream()
                .filter(l -> l.id().equals(lessonId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lekcja nie istnieje"));
        return jsonLoader.read(CONTENT_DIR + summary.file(), LessonDto.class);
    }
}
