package com.mojelingo.content;

import java.util.Random;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.LessonSummary;

@Service
public class LessonService {

    private final ContentService contentService;
    private final JsonLoader jsonLoader;
    private final Random random = new Random();

    public LessonService(ContentService contentService, JsonLoader jsonLoader) {
        this.contentService = contentService;
        this.jsonLoader = jsonLoader;
    }

    /** Lekcja z pliku albo generowana z kart etapu (LevelPath); opowiesc ze sciezki ma osobny adres. */
    public LessonDto getLesson(String courseId, String lessonId) {
        CourseDto course = contentService.findCourse(courseId);
        LessonSummary summary = course.findLesson(lessonId)
                .filter(l -> !LevelPath.STORY.equals(l.kind()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lekcja nie istnieje"));
        if (summary.file() != null) {
            return jsonLoader.read(ContentService.path(courseId, summary.file()), LessonDto.class);
        }
        LevelPath.Lesson lesson = contentService.generatedLesson(courseId, lessonId);
        if (lesson == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Lekcja nie istnieje");
        }
        return LevelPath.questions(lesson, contentService.findDeck(courseId, lesson.deckId()), course.lang(), random);
    }
}
