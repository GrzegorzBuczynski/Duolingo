package com.mojelingo.content;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.Set;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.LessonSummary;
import com.mojelingo.content.dto.QuestionDto;
import com.mojelingo.content.dto.SentenceSetDto;

/**
 * Lekcje zdaniowe sciezki: kazde zdanie tematu daje jedno pytanie - wybor tlumaczenia, skladanie z kafelkow,
 * skladanie ze sluchu albo wpisywanie (tylko krotkie zdania). Pytania losowane przy kazdym otwarciu lekcji.
 */
final class SentenceLessons {

    static final String ID_PREFIX = "zdania-";
    private static final int CHOICE = 2;
    private static final int LISTENING = 2;
    private static final int TYPING = 2;
    private static final int TYPING_MAX_WORDS = 6; // dluzsze zdanie ma zbyt wiele poprawnych tlumaczen
    private static final int OPTIONS = 4;
    private static final int DISTRACTORS = 2;

    private SentenceLessons() {
    }

    /** Zdanie w parze jezykow kursu; audio - gotowy adres nagrania jezyka uczonego albo null. */
    record Pair(String source, String target, String audio) {
    }

    record Lesson(String title, List<Pair> pairs) {
    }

    /** Pozycje sciezki dla lekcji zestawu (w kolejnosci z pliku). */
    static List<LessonSummary> summaries(SentenceSetDto set) {
        return set.lessons().stream().map(l -> new LessonSummary(ID_PREFIX + l.id(), title(l), null, null)).toList();
    }

    static Lesson lesson(SentenceSetDto.Lesson lesson, String sourceLang, String lang, String mediaBaseUrl) {
        return new Lesson(title(lesson), lesson.sentences().stream()
                .map(s -> new Pair(s.text(sourceLang), s.text(lang),
                        s.audio(lang) == null ? null : mediaBaseUrl + s.audio(lang)))
                .toList());
    }

    private static String title(SentenceSetDto.Lesson lesson) {
        return "Zdania: " + lesson.title();
    }

    static LessonDto questions(Lesson lesson, String lang, Random random) {
        List<Pair> rest = new ArrayList<>(lesson.pairs());
        Collections.shuffle(rest, random);

        // wpisywanie: najkrotsze zdania; pozostale typy - losowo
        List<Pair> typing = rest.stream()
                .filter(p -> words(p.target()).size() <= TYPING_MAX_WORDS)
                .sorted(Comparator.comparingInt(p -> words(p.target()).size()))
                .limit(TYPING).toList();
        rest.removeAll(typing);
        List<Pair> listening = rest.stream().filter(p -> p.audio() != null).limit(LISTENING).toList();
        rest.removeAll(listening);
        List<Pair> choice = List.copyOf(rest.subList(0, Math.min(CHOICE, rest.size())));
        rest.removeAll(choice);

        List<QuestionDto> out = new ArrayList<>();
        choice.forEach(p -> out.add(choice(p, lesson.pairs(), random)));
        rest.forEach(p -> out.add(new QuestionDto("word_blocks", p.source(), null, null,
                blocks(p, lesson.pairs(), random), null, null, words(p.target()), "Ułóż zdanie",
                null, null, null, null, null)));
        // word_blocks z nagraniem = skladanie ze sluchu (word: tekst dla glosu przegladarki, gdy nagranie nie zagra)
        listening.forEach(p -> out.add(new QuestionDto("word_blocks", "Ułóż usłyszane zdanie", null, null,
                blocks(p, lesson.pairs(), random), null, p.target(), words(p.target()), "Słuchanie",
                p.audio(), lang, null, null, null, p.source())));
        typing.forEach(p -> out.add(new QuestionDto("typing", p.source(), null,
                JsonNodeFactory.instance.arrayNode().add(p.target()), null, null, null, null, "Przetłumacz",
                null, null, null, null, null)));
        return new LessonDto(lesson.title(), List.copyOf(out));
    }

    private static QuestionDto choice(Pair pair, List<Pair> all, Random random) {
        List<Pair> wrong = new ArrayList<>(all);
        wrong.remove(pair);
        Collections.shuffle(wrong, random);
        List<Pair> options = new ArrayList<>(wrong.subList(0, Math.min(OPTIONS - 1, wrong.size())));
        options.add(pair);
        Collections.shuffle(options, random);
        return new QuestionDto("multiple_choice", pair.source(), options.stream().map(Pair::target).toList(),
                JsonNodeFactory.instance.textNode(pair.target()), null, null, null, null, "Wybierz tłumaczenie",
                null, null, null, options.stream().map(Pair::audio).toList(), null);
    }

    /** Slowa zdania i kilka slow z innych zdan lekcji, wymieszane. */
    private static List<String> blocks(Pair pair, List<Pair> all, Random random) {
        List<String> own = words(pair.target());
        Set<String> used = new HashSet<>();
        own.forEach(w -> used.add(w.toLowerCase(Locale.ROOT)));
        List<String> others = new ArrayList<>(all.stream().flatMap(p -> words(p.target()).stream()).toList());
        Collections.shuffle(others, random);
        List<String> blocks = new ArrayList<>(own);
        others.stream().filter(w -> used.add(w.toLowerCase(Locale.ROOT))).limit(DISTRACTORS).forEach(blocks::add);
        Collections.shuffle(blocks, random);
        return blocks;
    }

    /** Slowa bez interpunkcji na brzegach (jak bareWords we frontendzie). */
    static List<String> words(String text) {
        return Arrays.stream(text.split("\\s+"))
                .map(w -> w.replace('’', '\'').replaceAll("^[^\\p{L}\\p{N}]+|[^\\p{L}\\p{N}]+$", ""))
                .filter(w -> !w.isEmpty())
                .toList();
    }
}
