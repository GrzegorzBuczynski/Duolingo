package com.mojelingo.content;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.mojelingo.content.dto.CardDto;
import com.mojelingo.content.dto.DeckDto;
import com.mojelingo.content.dto.DeckSummary;
import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.LessonSummary;
import com.mojelingo.content.dto.Levels;
import com.mojelingo.content.dto.QuestionDto;
import com.mojelingo.content.dto.StorySummary;
import com.mojelingo.content.dto.UnitDto;

/**
 * Sciezka z etapami zaawansowania (A1...C2), budowana przy starcie z kolektorow z polem level:
 * dzial = poziom kolektora ("A1 · Podstawy"), lekcje = kolejne porcje ok. WORDS_PER_LESSON slow z podgrup
 * kolektora (w kolejnosci manifestu) przeplatane rowno lekcjami zdaniowymi poziomu (SentenceLessons),
 * opowiesci poziomu - rowno w drugiej polowie dzialu (korzystaja ze slow calego poziomu), ostatnia na koncu.
 * ID lekcji: "<talia>~<n>" (n od 1) - stale, dopoki podgrupa ma te same karty. Pytania lekcji
 * (pary, wybor, wpisywanie, sluchanie) generowane z jej kart przy kazdym otwarciu.
 */
final class LevelPath {

    static final int WORDS_PER_LESSON = 8;
    static final String STORY = "story";
    private static final int MATCH_GROUP = 4;
    private static final int TYPING = 2;
    private static final JsonNodeFactory JSON = JsonNodeFactory.instance;

    /** Lekcja generowana: karty [from, to) talii-podgrupy. */
    record Lesson(String deckId, String title, int from, int to) {
    }

    record Result(List<UnitDto> units, Map<String, Lesson> lessons) {
    }

    private LevelPath() {
    }

    static Result build(String courseId, List<DeckSummary> decks, Map<String, DeckDto> deckData,
            List<StorySummary> stories, Map<String, List<LessonSummary>> sentences) {
        Map<String, String> titles = new HashMap<>();
        decks.forEach(d -> titles.put(d.id(), d.title()));
        List<DeckSummary> collectors = decks.stream()
                .filter(d -> d.parts() != null && d.level() != null)
                .sorted(Comparator.comparingInt(d -> Levels.rank(d.level())))
                .toList();
        Map<String, List<StorySummary>> storiesByLevel = new LinkedHashMap<>();
        for (StorySummary s : stories) {
            if (s.level() != null) {
                storiesByLevel.computeIfAbsent(s.level(), l -> new ArrayList<>()).add(s);
            }
        }

        Map<String, List<LessonSummary>> sentencesByLevel = new HashMap<>(sentences);
        List<UnitDto> units = new ArrayList<>();
        Map<String, Lesson> lessons = new HashMap<>();
        Set<String> usedParts = new HashSet<>(); // podgrupa w dwoch kolektorach - lekcje tylko w pierwszym
        for (DeckSummary col : collectors) {
            List<LessonSummary> items = new ArrayList<>();
            for (String part : col.parts()) {
                DeckDto deck = deckData.get(part);
                if (!usedParts.add(part) || deck == null || deck.cards().isEmpty()) {
                    continue;
                }
                int n = deck.cards().size();
                int count = (n + WORDS_PER_LESSON - 1) / WORDS_PER_LESSON;
                for (int i = 0; i < count; i++) {
                    String id = part + "~" + (i + 1);
                    String title = titles.getOrDefault(part, deck.deckTitle()) + (count > 1 ? " " + (i + 1) : "");
                    // rowny podzial: bez koncowki z 1-2 slowami
                    lessons.put(id, new Lesson(part, title, i * n / count, (i + 1) * n / count));
                    items.add(new LessonSummary(id, title, null, null));
                }
            }
            if (!items.isEmpty() && sentencesByLevel.containsKey(col.level())) {
                interleave(items, sentencesByLevel.remove(col.level()), 0);
            }
            List<StorySummary> levelStories = storiesByLevel.remove(col.level());
            if (levelStories != null) {
                interleave(items, levelStories.stream()
                        .map(s -> new LessonSummary(s.id(), s.title(), null, STORY)).toList(), items.size() / 2);
            }
            if (!items.isEmpty()) {
                // tytul kolektora rowny poziomowi (np. "B2") - bez powtorzenia "B2 · B2"
                String title = col.title().equals(col.level()) ? col.level() : col.level() + " · " + col.title();
                units.add(new UnitDto(col.id(), title, col.level(), List.copyOf(items)));
            }
        }
        // opowiesci poziomow bez kolektora - osobny dzial
        storiesByLevel.entrySet().stream()
                .sorted(Comparator.comparingInt(e -> Levels.rank(e.getKey())))
                .forEach(e -> units.add(new UnitDto(courseId + "-opowiesci-" + e.getKey().toLowerCase(),
                        e.getKey() + " · Opowieści", e.getKey(),
                        e.getValue().stream().map(s -> new LessonSummary(s.id(), s.title(), null, STORY)).toList())));
        return new Result(List.copyOf(units), Map.copyOf(lessons));
    }

    /** Wstawia dodatkowe pozycje w rownych odstepach od pozycji start, ostatnia na koncu. */
    private static void interleave(List<LessonSummary> items, List<LessonSummary> extra, int start) {
        int n = items.size() - start;
        for (int i = extra.size(); i >= 1; i--) { // od konca - wczesniejsze pozycje sie nie przesuwaja
            items.add(start + i * n / extra.size(), extra.get(i - 1));
        }
    }

    /**
     * Pytania lekcji z jej kart: pary (po 4), wybor tlumaczenia dla kazdego slowa (zle odpowiedzi z calej
     * podgrupy), wpisywanie (2 slowa) i sluchanie (1 slowo z nagraniem tylu).
     */
    static LessonDto questions(Lesson lesson, DeckDto deck, String lang, Random random) {
        List<CardDto> cards = deck.cards().subList(lesson.from(), lesson.to());
        List<QuestionDto> out = new ArrayList<>();
        List<CardDto> order = new ArrayList<>(cards);
        Collections.shuffle(order, random);

        for (int i = 0; i < order.size(); i += MATCH_GROUP) {
            List<CardDto> group = uniqueSides(order.subList(i, Math.min(i + MATCH_GROUP, order.size())));
            if (group.size() >= 2) {
                out.add(new QuestionDto("matching", "Dopasuj pary", null, null, null,
                        group.stream().map(c -> List.of(c.front(), c.back())).toList(), null, null, null, null, null,
                        group.stream().map(c -> Arrays.asList(c.audioFront(), c.audioBack())).toList(), null, null));
            }
        }
        List<String> allBacks = deck.cards().stream().map(CardDto::back).distinct().toList();
        Map<String, String> backAudio = new HashMap<>(); // tyl -> nagranie (pierwsza karta z tym tylem)
        deck.cards().forEach(c -> {
            if (c.audioBack() != null) {
                backAudio.putIfAbsent(c.back(), c.audioBack());
            }
        });
        for (CardDto card : order) {
            List<String> wrong = new ArrayList<>(allBacks);
            wrong.remove(card.back());
            if (wrong.size() < 3) {
                continue;
            }
            Collections.shuffle(wrong, random);
            List<String> options = new ArrayList<>(wrong.subList(0, 3));
            options.add(card.back());
            Collections.shuffle(options, random);
            out.add(new QuestionDto("multiple_choice", "Jak jest '" + card.front() + "'?", options,
                    JSON.textNode(card.back()), null, null, null, null, null, null, null, null,
                    options.stream().map(backAudio::get).toList(), null));
        }
        for (CardDto card : order.subList(0, Math.min(TYPING, order.size()))) {
            out.add(new QuestionDto("typing", card.front(), null, answers(card.back()), null, null, null, null,
                    "Przetłumacz", null, null, null, null, null));
        }
        order.stream().skip(TYPING).filter(c -> c.audioBack() != null).findFirst()
                .ifPresent(c -> out.add(new QuestionDto("listening", "Odsłuchaj i wpisz, co słyszysz", null,
                        answers(c.back()), null, null, spoken(c.back()), null, null, c.audioBack(), lang, null, null, null,
                        c.front())));
        return new LessonDto(lesson.title(), List.copyOf(out));
    }

    /** Karty bez powtorzonego przodu ani tylu (przyciski par sa kluczowane tekstem). */
    private static List<CardDto> uniqueSides(List<CardDto> cards) {
        Set<String> seen = new HashSet<>();
        return cards.stream().filter(c -> seen.add("f:" + c.front()) && seen.add("b:" + c.back())).toList();
    }

    /** Poprawne odpowiedzi wpisywania: caly tyl i jego warianty ("a / b", "a, b", bez nawiasow, bez "to "). */
    static com.fasterxml.jackson.databind.node.ArrayNode answers(String back) {
        Set<String> variants = new LinkedHashSet<>();
        variants.add(back.trim());
        String plain = back.replaceAll("\\([^)]*\\)", " ").replaceAll("\\s+", " ").trim();
        variants.add(plain);
        for (String part : plain.split("[/,;]")) {
            String v = part.trim();
            if (!v.isEmpty()) {
                variants.add(v);
                if (v.startsWith("to ")) {
                    variants.add(v.substring(3).trim());
                }
            }
        }
        variants.remove("");
        com.fasterxml.jackson.databind.node.ArrayNode node = JSON.arrayNode();
        variants.forEach(node::add);
        return node;
    }

    /** Tekst do syntezy przegladarki, gdy nagranie nie zadziala: bez dopiskow w nawiasach, "a / b" -> "a, b". */
    private static String spoken(String back) {
        return back.replaceAll("\\([^)]*\\)", " ").replace("/", ",").replaceAll("\\s+", " ").trim();
    }
}
