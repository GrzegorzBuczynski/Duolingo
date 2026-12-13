package com.mojelingo.content;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.CourseIndexDto;
import com.mojelingo.content.dto.DeckDto;
import com.mojelingo.content.dto.DeckSummary;
import com.mojelingo.content.dto.VocabSetDto;

import jakarta.annotation.PostConstruct;

/**
 * Katalog tresci ladowany raz przy starcie: content/index.json -> content/{kurs}/course.json -> talie.
 * Talie kursu = talie z plikow (decks) + talie generowane z zestawow slownictwa (vocab) dla pary jezykow.
 * ID talii musi byc unikalne globalnie - stan fiszek w bazie kluczuje sie po (user, deck_id, card_id).
 */
@Service
public class ContentService {

    static final String CONTENT_DIR = "/content/";

    private final JsonLoader jsonLoader;
    private final String mediaBaseUrl;
    private final Map<String, VocabSetDto> vocabSets = new HashMap<>();
    private List<CourseDto> courses;
    private Map<String, DeckDto> decks;

    public ContentService(JsonLoader jsonLoader, @Value("${app.media-base-url:/media/}") String mediaBaseUrl) {
        this.jsonLoader = jsonLoader;
        this.mediaBaseUrl = mediaBaseUrl;
    }

    @PostConstruct
    void load() {
        CourseIndexDto index = jsonLoader.read(CONTENT_DIR + "index.json", CourseIndexDto.class);
        List<CourseDto> loadedCourses = new ArrayList<>();
        Map<String, DeckDto> loadedDecks = new HashMap<>();
        for (String courseId : index.courses()) {
            CourseDto raw = jsonLoader.read(path(courseId, "course.json"), CourseDto.class);
            if (!courseId.equals(raw.id())) {
                throw new IllegalStateException("course.json w katalogu " + courseId + " ma id " + raw.id());
            }
            List<DeckSummary> summaries = new ArrayList<>();
            for (DeckSummary summary : raw.decks() == null ? List.<DeckSummary>of() : raw.decks()) {
                DeckDto deck = jsonLoader.read(path(courseId, summary.file()), DeckDto.class);
                register(loadedDecks, summary.id(), deck);
                summaries.add(new DeckSummary(summary.id(), summary.title(), summary.file(), deck.cards().size()));
            }
            for (String setId : raw.vocab() == null ? List.<String>of() : raw.vocab()) {
                for (VocabDeckBuilder.VocabDeck vd : VocabDeckBuilder.build(courseId, raw.sourceLang(), raw.lang(),
                        vocabSet(setId), mediaBaseUrl)) {
                    register(loadedDecks, vd.id(), vd.deck());
                    summaries.add(new DeckSummary(vd.id(), vd.title(), null, vd.deck().cards().size()));
                }
            }
            loadedCourses.add(new CourseDto(raw.id(), raw.name(), raw.icon(), raw.lang(), raw.sourceLang(),
                    raw.path() == null ? List.of() : raw.path(), List.copyOf(summaries), raw.vocab()));
        }
        courses = List.copyOf(loadedCourses);
        decks = Map.copyOf(loadedDecks);
    }

    public List<CourseDto> getCourses() {
        return courses;
    }

    public CourseDto findCourse(String courseId) {
        return courses.stream()
                .filter(c -> c.id().equals(courseId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Kurs nie istnieje"));
    }

    public DeckDto findDeck(String courseId, String deckId) {
        if (!findCourse(courseId).hasDeck(deckId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Talia nie istnieje");
        }
        return decks.get(deckId);
    }

    private VocabSetDto vocabSet(String setId) {
        return vocabSets.computeIfAbsent(setId,
                id -> jsonLoader.read(CONTENT_DIR + "vocab/" + id + ".json", VocabSetDto.class));
    }

    private static void register(Map<String, DeckDto> decks, String deckId, DeckDto deck) {
        if (decks.putIfAbsent(deckId, deck) != null) {
            throw new IllegalStateException("Zduplikowane ID talii: " + deckId);
        }
    }

    static String path(String courseId, String file) {
        return CONTENT_DIR + courseId + "/" + file;
    }
}
