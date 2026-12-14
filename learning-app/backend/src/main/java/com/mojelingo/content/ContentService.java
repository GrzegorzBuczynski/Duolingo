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
import com.mojelingo.content.dto.LessonSummary;
import com.mojelingo.content.dto.SentenceSetDto;
import com.mojelingo.content.dto.StoryDto;
import com.mojelingo.content.dto.StorySummary;
import com.mojelingo.content.dto.UnitDto;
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
    private final VerbCatalog verbCatalog;
    private final String mediaBaseUrl;
    private final Map<String, VocabSetDto> vocabSets = new HashMap<>();
    private List<CourseDto> courses;
    private Map<String, DeckDto> decks;
    private Map<String, LevelPath.Lesson> generatedLessons; // klucz: "<kurs>/<lekcja>"
    private Map<String, SentenceLessons.Lesson> sentenceLessons; // klucz jw.

    public ContentService(JsonLoader jsonLoader, VerbCatalog verbCatalog,
            @Value("${app.media-base-url:/media/}") String mediaBaseUrl) {
        this.jsonLoader = jsonLoader;
        this.verbCatalog = verbCatalog;
        this.mediaBaseUrl = mediaBaseUrl;
    }

    @PostConstruct
    void load() {
        CourseIndexDto index = jsonLoader.read(CONTENT_DIR + "index.json", CourseIndexDto.class);
        List<CourseDto> loadedCourses = new ArrayList<>();
        Map<String, DeckDto> loadedDecks = new HashMap<>();
        Map<String, LevelPath.Lesson> loadedLessons = new HashMap<>();
        Map<String, SentenceLessons.Lesson> loadedSentences = new HashMap<>();
        List<SentenceSetDto> sentenceSets = Levels.ORDER.stream()
                .map(l -> CONTENT_DIR + "sentences/" + l + ".json").filter(jsonLoader::exists)
                .map(f -> jsonLoader.read(f, SentenceSetDto.class)).toList();
        for (String courseId : index.courses()) {
            CourseDto raw = jsonLoader.read(path(courseId, "course.json"), CourseDto.class);
            if (!courseId.equals(raw.id())) {
                throw new IllegalStateException("course.json w katalogu " + courseId + " ma id " + raw.id());
            }
            CardAudioDto ownAudio = cardAudio(courseId);
            List<DeckSummary> summaries = new ArrayList<>();
            Map<String, String> vocabRefs = new HashMap<>(); // "zestaw/NN@B1" i "zestaw/NN" -> ID talii
            for (DeckSummary summary : raw.decks() == null ? List.<DeckSummary>of() : raw.decks()) {
                DeckDto deck = withAudio(jsonLoader.read(path(courseId, summary.file()), DeckDto.class), ownAudio);
                register(loadedDecks, summary.id(), deck);
                summaries.add(new DeckSummary(summary.id(), summary.title(), summary.file(), deck.cards().size()));
            }
            List<CardDto> fileCards = summaries.stream()
                    .flatMap(s -> loadedDecks.get(s.id()).cards().stream()).toList();
            for (String setId : raw.vocab() == null ? List.<String>of() : raw.vocab()) {
                for (VocabDeckBuilder.VocabDeck vd : VocabDeckBuilder.build(courseId, raw.sourceLang(), raw.lang(),
                        vocabSet(setId), fileCards)) {
                    register(loadedDecks, vd.id(), withAudio(vd.deck(), ownAudio));
                    summaries.add(new DeckSummary(vd.id(), vd.title(), null, vd.deck().cards().size(), null, vd.level()));
                    vd.refs().forEach(r -> vocabRefs.put(r, vd.id()));
                }
            }
            List<DeckSummary> allDecks = new ArrayList<>(); // kolektory na poczatku listy
            for (String name : raw.collectors() == null ? List.<String>of() : raw.collectors()) {
                CollectorDto manifest = jsonLoader.read(CONTENT_DIR + "collectors/" + name + ".json",
                        CollectorDto.class);
                List<String> parts = collectorParts(manifest, summaries, vocabRefs);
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
            // sciezka: lekcje z plikow (course.json), potem etapy A1...C2 z kolektorow, zdan i opowiesci
            List<UnitDto> path = new ArrayList<>(raw.path() == null ? List.of() : raw.path());
            Map<String, List<LessonSummary>> sentences = new HashMap<>();
            boolean languages = raw.lang() != null && raw.sourceLang() != null; // kurs niejezykowy - bez zdan
            for (SentenceSetDto set : languages ? sentenceSets : List.<SentenceSetDto>of()) {
                sentences.put(set.level(), SentenceLessons.summaries(set));
                set.lessons().forEach(l -> loadedSentences.put(courseId + "/" + SentenceLessons.ID_PREFIX + l.id(),
                        SentenceLessons.lesson(l, raw.sourceLang(), raw.lang(), mediaBaseUrl)));
            }
            LevelPath.Result levels = LevelPath.build(courseId, allDecks, loadedDecks, stories, sentences);
            path.addAll(levels.units());
            levels.lessons().forEach((id, lesson) -> loadedLessons.put(courseId + "/" + id, lesson));
            loadedCourses.add(new CourseDto(raw.id(), raw.name(), raw.icon(), raw.lang(), raw.sourceLang(),
                    List.copyOf(path), List.copyOf(allDecks), List.copyOf(stories),
                    verbCatalog.list(raw.lang(), raw.sourceLang()).size(),
                    raw.vocab(), raw.collectors()));
        }
        courses = List.copyOf(loadedCourses);
        decks = Map.copyOf(loadedDecks);
        generatedLessons = Map.copyOf(loadedLessons);
        sentenceLessons = Map.copyOf(loadedSentences);
    }

    /** Lekcja sciezki generowana z kart (LevelPath) albo null, gdy to lekcja z pliku. */
    LevelPath.Lesson generatedLesson(String courseId, String lessonId) {
        return generatedLessons.get(courseId + "/" + lessonId);
    }

    /** Lekcja zdaniowa sciezki (SentenceLessons) albo null. */
    SentenceLessons.Lesson sentenceLesson(String courseId, String lessonId) {
        return sentenceLessons.get(courseId + "/" + lessonId);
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
    /**
     * Talie kolektora: "zestaw/NN" - talia kategorii na poziomie kolektora (bez poziomu - domowa), inaczej ID talii
     * z pliku. Czesci, ktorych kurs nie ma (albo kategoria bez slow tego poziomu), sa pomijane.
     */
    private static List<String> collectorParts(CollectorDto manifest, List<DeckSummary> courseDecks,
            Map<String, String> vocabRefs) {
        List<String> owned = courseDecks.stream().map(DeckSummary::id).toList();
        return manifest.parts().stream()
                .map(part -> part.contains("/")
                        ? vocabRefs.get(manifest.level() == null ? part : part + "@" + manifest.level())
                        : part)
                .filter(id -> id != null && owned.contains(id))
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

    /** Wlasne nagrania kart kursu (content/<kurs>/audio.json) albo brak. */
    private CardAudioDto cardAudio(String courseId) {
        String file = path(courseId, "audio.json");
        return jsonLoader.exists(file) ? jsonLoader.read(file, CardAudioDto.class) : CardAudioDto.NONE;
    }

    /** Strona karty z wlasnym nagraniem dostaje je zamiast nagrania z zestawu. */
    private DeckDto withAudio(DeckDto deck, CardAudioDto own) {
        if (own.cards().isEmpty() && own.fronts().isEmpty()) {
            return deck;
        }
        List<CardDto> cards = deck.cards().stream()
                .map(c -> new CardDto(c.id(), c.front(), c.back(),
                        own(own.fronts(), c.id(), c.audioFront()), own(own.cards(), c.id(), c.audioBack())))
                .toList();
        return new DeckDto(deck.deckTitle(), deck.frontLang(), deck.backLang(), cards);
    }

    private String own(Map<String, String> audio, String cardId, String fallback) {
        String file = audio.get(cardId);
        return file == null ? fallback : mediaBaseUrl + file;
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
