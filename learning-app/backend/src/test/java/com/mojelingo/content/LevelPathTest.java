package com.mojelingo.content;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

import com.mojelingo.content.dto.CardDto;
import com.mojelingo.content.dto.DeckDto;
import com.mojelingo.content.dto.DeckSummary;
import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.LessonSummary;
import com.mojelingo.content.dto.QuestionDto;
import com.mojelingo.content.dto.StorySummary;
import com.mojelingo.content.dto.UnitDto;

class LevelPathTest {

    private static DeckDto deck(String prefix, int n, boolean audio) {
        List<CardDto> cards = IntStream.rangeClosed(1, n)
                .mapToObj(i -> new CardDto(prefix + i, "przod " + prefix + i, "back " + prefix + i, null,
                        audio ? "/media/fr/tts/" + prefix + i + ".m4a" : null))
                .toList();
        return new DeckDto(prefix, "pl", "fr", cards);
    }

    private static DeckSummary collector(String id, String title, String level, List<String> parts) {
        return new DeckSummary(id, title, null, 0, parts, level);
    }

    private static final Map<String, DeckDto> DECKS = Map.of(
            "k-a", deck("a", 9, true),
            "k-b", deck("b", 3, false),
            "k-c", deck("c", 16, true));

    private static final List<DeckSummary> SUMMARIES = List.of(
            // kolektor A2 przed A1 na liscie - sciezka i tak od A1
            collector("k-rozszerzenie", "Rozszerzenie", "A2", List.of("k-c", "k-a")),
            collector("k-podstawy", "Podstawy", "A1", List.of("k-a", "k-b")),
            new DeckSummary("k-a", "Kategoria A", null, 9),
            new DeckSummary("k-b", "Kategoria B", null, 3),
            new DeckSummary("k-c", "Kategoria C", null, 16));

    @Test
    void unitsPerLevelWithEvenLessonsAndStories() {
        List<StorySummary> stories = List.of(
                new StorySummary("s2", "Opowiesc A2", null, 5, "A2"),
                new StorySummary("s1", "Opowiesc A1", null, 5, "A1"),
                new StorySummary("s3", "Opowiesc B1", null, 5, "B1"));
        LevelPath.Result r = LevelPath.build("k", SUMMARIES, DECKS, stories, Map.of());

        List<String> units = r.units().stream().map(UnitDto::title).toList();
        assertEquals(List.of("A1 · Podstawy", "A2 · Rozszerzenie", "B1 · Opowieści"), units);
        assertEquals(List.of("A1", "A2", "B1"), r.units().stream().map(UnitDto::level).toList());

        List<String> a1 = r.units().get(0).lessons().stream().map(LessonSummary::id).toList();
        // 9 kart -> 2 lekcje (4 + 5), 3 karty -> 1 lekcja, na koncu opowiesc A1
        assertEquals(List.of("k-a~1", "k-a~2", "k-b~1", "s1"), a1);
        assertEquals(4, r.lessons().get("k-a~1").to() - r.lessons().get("k-a~1").from());
        assertEquals(5, r.lessons().get("k-a~2").to() - r.lessons().get("k-a~2").from());
        assertEquals("Kategoria A 2", r.lessons().get("k-a~2").title());
        assertEquals("Kategoria B", r.lessons().get("k-b~1").title());
        assertEquals(LevelPath.STORY, r.units().get(0).lessons().get(3).kind());

        // k-a juz w A1 - w A2 tylko k-c (16 kart -> 2 lekcje po 8)
        List<String> a2 = r.units().get(1).lessons().stream().map(LessonSummary::id).toList();
        assertEquals(List.of("k-c~1", "k-c~2", "s2"), a2);
    }

    @Test
    void sentenceLessonsSpreadEvenlyBeforeStories() {
        List<StorySummary> stories = List.of(new StorySummary("s1", "Opowiesc A1", null, 5, "A1"));
        List<LessonSummary> sentences = List.of(new LessonSummary("z1", "Zdania 1", null, null),
                new LessonSummary("z2", "Zdania 2", null, null));
        LevelPath.Result r = LevelPath.build("k", SUMMARIES, DECKS, stories, Map.of("A1", sentences));
        assertEquals(List.of("k-a~1", "z1", "k-a~2", "k-b~1", "z2", "s1"),
                r.units().get(0).lessons().stream().map(LessonSummary::id).toList());
    }

    @Test
    void manyStoriesSpreadOverSecondHalfOfLevel() {
        List<StorySummary> stories = IntStream.rangeClosed(1, 3)
                .mapToObj(i -> new StorySummary("s" + i, "Opowiesc " + i, null, 5, "A1")).toList();
        LevelPath.Result r = LevelPath.build("k", SUMMARIES, DECKS, stories, Map.of());
        // 3 lekcje slow: pierwsza bez opowiesci, potem przeplatane, ostatnia opowiesc na koncu
        assertEquals(List.of("k-a~1", "s1", "k-a~2", "s2", "k-b~1", "s3"),
                r.units().get(0).lessons().stream().map(LessonSummary::id).toList());
    }

    @Test
    void questionsFromLessonCards() {
        LevelPath.Lesson lesson = new LevelPath.Lesson("k-c", "Kategoria C 1", 0, 8);
        LessonDto dto = LevelPath.questions(lesson, DECKS.get("k-c"), "fr", new Random(1));
        assertEquals("Kategoria C 1", dto.lessonTitle());

        List<QuestionDto> byType = new ArrayList<>(dto.questions());
        long matching = byType.stream().filter(q -> q.type().equals("matching")).count();
        long choice = byType.stream().filter(q -> q.type().equals("multiple_choice")).count();
        long typing = byType.stream().filter(q -> q.type().equals("typing")).count();
        long listening = byType.stream().filter(q -> q.type().equals("listening")).count();
        assertEquals(2, matching);
        assertEquals(8, choice);
        assertEquals(2, typing);
        assertEquals(1, listening);

        for (QuestionDto q : byType) {
            if (q.type().equals("multiple_choice")) {
                assertEquals(4, q.options().stream().distinct().count());
                assertTrue(q.options().contains(q.correct().asText()));
                assertEquals(4, q.optionAudio().size());
                assertTrue(q.optionAudio().stream().allMatch(a -> a.startsWith("/media/fr/tts/")));
            }
            if (q.type().equals("matching")) {
                assertEquals(q.pairs().size(), q.pairAudio().size());
                assertTrue(q.pairAudio().stream().allMatch(a -> a.get(0) == null && a.get(1).startsWith("/media/fr/tts/")));
            }
            if (q.type().equals("listening")) {
                assertEquals("fr", q.lang());
                assertTrue(q.translation() != null && !q.translation().isBlank());
                assertTrue(q.audio().startsWith("/media/fr/tts/"));
            }
        }
        // tylko karty tej lekcji
        assertTrue(byType.stream().filter(q -> q.type().equals("matching"))
                .flatMap(q -> q.pairs().stream()).allMatch(p -> Integer.parseInt(p.get(1).substring(6)) <= 8));
    }

    @Test
    void noListeningWithoutAudio() {
        LevelPath.Lesson lesson = new LevelPath.Lesson("k-b", "Kategoria B", 0, 3);
        LessonDto dto = LevelPath.questions(lesson, DECKS.get("k-b"), "fr", new Random(2));
        assertTrue(dto.questions().stream().noneMatch(q -> q.type().equals("listening")));
        // 3 karty: za malo zlych odpowiedzi na wybor (potrzeba 3) - brak pytan wyboru
        assertTrue(dto.questions().stream().noneMatch(q -> q.type().equals("multiple_choice")));
    }

    @Test
    void typingAnswerVariants() {
        List<String> v = new ArrayList<>();
        LevelPath.answers("to wake up (rano) / to get up").forEach(n -> v.add(n.asText()));
        assertTrue(v.contains("to wake up (rano) / to get up"));
        assertTrue(v.contains("to wake up"));
        assertTrue(v.contains("wake up"));
        assertTrue(v.contains("get up"));
        List<String> w = new ArrayList<>();
        LevelPath.answers("mean, wicked").forEach(n -> w.add(n.asText()));
        assertEquals(List.of("mean, wicked", "mean", "wicked"), w);
    }
}
