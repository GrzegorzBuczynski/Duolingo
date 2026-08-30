package com.mojelingo.content;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.ManifestDto;

import jakarta.annotation.PostConstruct;

@Service
public class ContentService {

    private static final String CONTENT_DIR = "/content/";

    private final JsonLoader jsonLoader;
    private ManifestDto manifest;

    public ContentService(JsonLoader jsonLoader) {
        this.jsonLoader = jsonLoader;
    }

    @PostConstruct
    void loadManifest() {
        manifest = jsonLoader.read(CONTENT_DIR + "manifest.json", ManifestDto.class);
    }

    public List<CourseDto> getCourses() {
        return manifest.courses();
    }

    public CourseDto findCourse(String courseId) {
        return manifest.courses().stream()
                .filter(c -> c.id().equals(courseId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Kurs nie istnieje"));
    }
}
