package com.mojelingo.content;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.dto.CardAudioDto;
import com.mojelingo.content.dto.CardDto;
import com.mojelingo.content.dto.CollectorDto;
import com.mojelingo.content.dto.Levels;
import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.CourseIndexDto;
import com.mojelingo.content.dto.DeckDto;
import com.mojelingo.content.dto.DeckSummary;
import com.mojelingo.content.dto.StoryDto;
import com.mojelingo.content.dto.StorySummary;
import com.mojelingo.content.dto.VocabSetDto;

import jakarta.annotation.PostConstruct;

/**
 * Katalog tresci ladowany raz przy starcie: content/index.json -> content/{kurs}/course.json -> talie.
 * Talie kursu = kolektory (collectors, na poczatku listy) + talie z plikow (decks) + talie generowane
 * z zestawow slownictwa (vocab) dla pary jezykow. Kolektor to talia zbiorcza z kart swoich podgrup.
 * ID talii unikalne globalnie (przebiegi w deck_progress); stan kart kluczuje sie po (user, kurs, karta).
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
            Map<String, String> ownAudio = cardAudio(courseId);
            List<DeckSummary> summaries = new ArrayList<>();
            for (DeckSummary summary : raw.decks() == null ? List.<DeckSummary>of() : raw.decks()) {
                DeckDto deck = withAudio(jsonLoader.read(path(courseId, summary.file()), DeckDto.class), ownAudio);
                register(loadedDecks, summary.id(), deck);
                summaries.add(new DeckSummary(summary.id(), summary.title(), summary.file(), deck.cards().size()));
            }
            for (String setId : raw.vocab() == null ? List.<String>of() : raw.vocab()) {
                for (VocabDeckBuilder.VocabDeck vd : VocabDeckBuilder.build(courseId, raw.sourceLang(), raw.lang(),
                        vocabSet(setId), mediaBaseUrl)) {
                    register(loadedDecks, vd.id(), withAudio(vd.deck(), ownAudio));
                    summaries.add(new DeckSummary(vd.id(), vd.title(), null, vd.deck().cards().size()));
                }
            }
            List<DeckSummary> allDecks = new ArrayList<>(); // kolektory na poczatku listy
            for (String name : raw.collectors() == null ? List.<String>of() : raw.collectors()) {
                CollectorDto manifest = jsonLoader.read(CONTENT_DIR + "collectors/" + name + ".json",
                        CollectorDto.class);
                List<String> parts = collectorParts(courseId, manifest, summaries);
                if (parts.isEmpty()) {
                    continue;
                }
                List<CardDto> cards = collectorCards(parts, loadedDecks);
                String id = courseId + "-" + name;
                register(loadedDecks, id, new DeckDto(manifest.title(), raw.sourceLang(), raw.lang(), cards));
                allDecks.add(new DeckSummary(id, manifest.title(), null, cards.size(), parts, manifest.level()));
            }
            allDecks.addAll(summaries);
            List<StorySummary> stories = new ArrayList<>();
            for (StorySummary story : raw.stories() == null ? List.<StorySummary>of() : raw.stories()) {
                StoryDto data = jsonLoader.read(path(courseId, story.file()), StoryDto.class);
                if (!story.id().equals(data.id())) {
                    throw new IllegalStateException("Opowiesc " + story.file() + " ma id " + data.id());
                }
                stories.add(new StorySummary(story.id(), story.title(), story.file(), data.sentences().size(),
                        data.level()));
            }
            stories.sort(Comparator.comparingInt(s -> Levels.rank(s.level()))); // stabilne: w poziomie kolejnosc z course.json
            loadedCourses.add(new CourseDto(raw.id(), raw.name(), raw.icon(), raw.lang(), raw.sourceLang(),
                    raw.path() == null ? List.of() : raw.path(), List.copyOf(allDecks), List.copyOf(stories),
                    raw.vocab(), raw.collectors()));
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

    /**
     * Podgrupy kolektora "<kurs>-<nazwa>", ktore kurs ma (pozostale pomijane); kolektor bez zadnej
     * podgrupy w kursie nie powstaje. "<zestaw>/<kategoria>" -> ID talii slownictwa "<kurs>-<zestaw>-<kategoria>".
     */
    private static List<String> collectorParts(String courseId, CollectorDto manifest, List<DeckSummary> courseDecks) {
        List<String> owned = courseDecks.stream().map(DeckSummary::id).toList();
        return manifest.parts().stream()
                .map(part -> part.contains("/") ? courseId + "-" + part.replace('/', '-') : part)
                .filter(owned::contains)
                .toList();
    }

    /** Karty podgrup po kolei; karta obecna w kilku podgrupach tylko raz (duplikaty wylapuje tools/course.js). */
    private static List<CardDto> collectorCards(List<String> parts, Map<String, DeckDto> decks) {
        Map<String, CardDto> cards = new LinkedHashMap<>();
        for (String part : parts) {
            decks.get(part).cards().forEach(c -> cards.putIfAbsent(c.id(), c));
        }
        return List.copyOf(cards.values());
    }

    /** Wlasne nagrania kart kursu (content/<kurs>/audio.json) albo pusta mapa. */
    private Map<String, String> cardAudio(String courseId) {
        String file = path(courseId, "audio.json");
        return jsonLoader.exists(file) ? jsonLoader.read(file, CardAudioDto.class).cards() : Map.of();
    }

    /** Tyl karty z wlasnym nagraniem dostaje je zamiast nagrania z zestawu. */
    private DeckDto withAudio(DeckDto deck, Map<String, String> ownAudio) {
        if (ownAudio.isEmpty()) {
            return deck;
        }
        List<CardDto> cards = deck.cards().stream()
                .map(c -> ownAudio.containsKey(c.id())
                        ? new CardDto(c.id(), c.front(), c.back(), c.audioFront(), mediaBaseUrl + ownAudio.get(c.id()))
                        : c)
                .toList();
        return new DeckDto(deck.deckTitle(), deck.frontLang(), deck.backLang(), cards);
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
