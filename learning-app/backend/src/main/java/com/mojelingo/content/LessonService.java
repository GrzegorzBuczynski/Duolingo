package com.mojelingo.content;

import java.util.HashMap;
import java.util.Map;
import java.util.Random;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.LessonAudioDto;
import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.LessonSummary;

@Service
public class LessonService {

    private final ContentService contentService;
    private final JsonLoader jsonLoader;
    private final String mediaBaseUrl;
    private final Random random = new Random();

    public LessonService(ContentService contentService, JsonLoader jsonLoader,
            @Value("${app.media-base-url:/media/}") String mediaBaseUrl) {
        this.contentService = contentService;
        this.jsonLoader = jsonLoader;
        this.mediaBaseUrl = mediaBaseUrl;
    }

    /** Nagrania z pliku: obcy tekst -> adres (pusto, gdy pliku nie ma). */
    private Map<String, String> recordings(String file) {
        if (!jsonLoader.exists(file)) {
            return Map.of();
        }
        Map<String, String> urls = new HashMap<>();
        jsonLoader.read(file, LessonAudioDto.class).texts().forEach((text, path) -> urls.put(text, mediaBaseUrl + path));
        return urls;
    }

    /** Lekcja z pliku, zdaniowa (SentenceLessons) albo generowana z kart etapu (LevelPath); opowiesc ze sciezki ma osobny adres. */
    public LessonDto getLesson(String courseId, String lessonId) {
        CourseDto course = contentService.findCourse(courseId);
        LessonDto lesson = lesson(course, courseId, lessonId);
        return LessonAudio.withBlocks(lesson, recordings(ContentService.CONTENT_DIR + "words/" + course.lang() + ".json"));
    }

    private LessonDto lesson(CourseDto course, String courseId, String lessonId) {
        LessonSummary summary = course.findLesson(lessonId)
                .filter(l -> !LevelPath.STORY.equals(l.kind()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lekcja nie istnieje"));
        if (summary.file() != null) {
            LessonDto lesson = jsonLoader.read(ContentService.path(courseId, summary.file()), LessonDto.class);
            return LessonAudio.apply(lesson, recordings(ContentService.path(courseId, "lesson-audio.json")), course.lang());
        }
        SentenceLessons.Lesson sentences = contentService.sentenceLesson(courseId, lessonId);
        if (sentences != null) {
            return SentenceLessons.questions(sentences, course.lang(), random);
        }
        LevelPath.Lesson lesson = contentService.generatedLesson(courseId, lessonId);
        if (lesson == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Lekcja nie istnieje");
        }
        return LevelPath.questions(lesson, contentService.findDeck(courseId, lesson.deckId()), course.lang(), random);
    }
}
