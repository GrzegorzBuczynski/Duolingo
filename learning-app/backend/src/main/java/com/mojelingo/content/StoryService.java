package com.mojelingo.content;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.StoryDto;
import com.mojelingo.content.dto.StorySummary;
import com.mojelingo.content.dto.VerbSummary;

/** Opowiesci kursu: plik z content/<kurs>/stories, sciezki nagran zamieniane na adresy (prefiks media). */
@Service
public class StoryService {

    private final ContentService contentService;
    private final VerbCatalog verbCatalog;
    private final JsonLoader jsonLoader;
    private final String mediaBaseUrl;

    public StoryService(ContentService contentService, VerbCatalog verbCatalog, JsonLoader jsonLoader,
            @Value("${app.media-base-url:/media/}") String mediaBaseUrl) {
        this.contentService = contentService;
        this.verbCatalog = verbCatalog;
        this.jsonLoader = jsonLoader;
        this.mediaBaseUrl = mediaBaseUrl;
    }

    public StoryDto getStory(String courseId, String storyId) {
        CourseDto course = contentService.findCourse(courseId);
        StorySummary summary = course.stories().stream()
                .filter(s -> s.id().equals(storyId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Opowieść nie istnieje"));
        StoryDto raw = jsonLoader.read(ContentService.path(courseId, summary.file()), StoryDto.class);
        Set<String> verbs = verbCatalog.list(course.lang(), course.sourceLang()).stream()
                .map(VerbSummary::id).collect(Collectors.toSet());
        Map<String, StoryDto.Gloss> glossary = new LinkedHashMap<>();
        raw.glossary().forEach((key, g) -> glossary.put(key, new StoryDto.Gloss(g.t(), url(g.audio()),
                g.verb() != null && verbs.contains(g.verb()) ? g.verb() : null)));
        return new StoryDto(raw.id(), raw.title(), raw.lang(), raw.level(),
                raw.sentences().stream()
                        .map(s -> new StoryDto.Sentence(s.text(), s.translation(), url(s.audio()), url(s.audioSlow())))
                        .toList(),
                glossary);
    }

    private String url(String mediaPath) {
        return mediaPath == null ? null : mediaBaseUrl + mediaPath;
    }
}
