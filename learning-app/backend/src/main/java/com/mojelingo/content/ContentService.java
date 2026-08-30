package com.mojelingo.content;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.LessonSummary;
import com.mojelingo.content.dto.ManifestDto;

import jakarta.annotation.PostConstruct;

@Service
public class ContentService {

    private static final String CONTENT_DIR = "/content/";

    private final ObjectMapper mapper;
    private ManifestDto manifest;

    public ContentService(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    @PostConstruct
    void loadManifest() {
        manifest = readJson(CONTENT_DIR + "manifest.json", ManifestDto.class);
    }

    public LessonDto getLesson(String courseId, String lessonId) {
        LessonSummary summary = findLesson(courseId, lessonId);
        return readJson(CONTENT_DIR + summary.file(), LessonDto.class);
    }

    public List<CourseDto> getCourses() {
        return manifest.courses();
    }

    private LessonSummary findLesson(String courseId, String lessonId) {
        return manifest.courses().stream()
                .filter(c -> c.id().equals(courseId))
                .flatMap(c -> c.lessons().stream())
                .filter(l -> l.id().equals(lessonId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lekcja nie istnieje"));
    }

    private <T> T readJson(String path, Class<T> type) {
        try (InputStream in = getClass().getResourceAsStream(path)) {
            if (in == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Brak pliku: " + path);
            }
            return mapper.readValue(in, type);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Błąd parsowania: " + path);
        }
    }
}
