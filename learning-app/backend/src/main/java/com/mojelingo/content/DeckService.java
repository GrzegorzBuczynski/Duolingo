package com.mojelingo.content;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.DeckDto;
import com.mojelingo.content.dto.DeckSummary;

@Service
public class DeckService {

    private static final String CONTENT_DIR = "/content/";

    private final ContentService contentService;
    private final JsonLoader jsonLoader;

    public DeckService(ContentService contentService, JsonLoader jsonLoader) {
        this.contentService = contentService;
        this.jsonLoader = jsonLoader;
    }

    public DeckDto getDeck(String courseId, String deckId) {
        CourseDto course = contentService.findCourse(courseId);
        if (course.decks() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Kurs nie zawiera fiszek");
        }
        DeckSummary deck = course.decks().stream()
                .filter(d -> d.id().equals(deckId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Talia nie istnieje"));
        return jsonLoader.read(CONTENT_DIR + deck.file(), DeckDto.class);
    }
}
