package com.mojelingo.content;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.QuestionDto;
import com.mojelingo.content.dto.SentenceSetDto;

class SentenceLessonsTest {

    /** 8 zdan: i-te ma i+2 slow po francusku. */
    private static SentenceSetDto.Lesson lesson(boolean audio) {
        List<SentenceSetDto.Sentence> sentences = IntStream.rangeClosed(1, 8).mapToObj(i -> new SentenceSetDto.Sentence(
                "Zdanie " + i + ".", "Sentence " + i + ".", "Frase " + i + ".",
                "Phrase" + i + IntStream.rangeClosed(1, i + 1).mapToObj(k -> " mot" + i + "x" + k).reduce("", String::concat)
                        + " ?",
                audio ? Map.of("fr", "fr/tts/" + i + ".m4a") : null)).toList();
        return new SentenceSetDto.Lesson("a1-01", "Rodzina", sentences);
    }

    private static LessonDto questions(boolean audio, int seed) {
        return SentenceLessons.questions(SentenceLessons.lesson(lesson(audio), "es", "fr", "/media/"), "fr", new Random(seed));
    }

    @Test
    void everySentenceOnceInOneQuestion() {
        for (int seed = 0; seed < 20; seed++) {
            LessonDto dto = questions(true, seed);
            assertEquals("Zdania: Rodzina", dto.lessonTitle());
            assertEquals(8, dto.questions().size());
            assertEquals(2, count(dto, "multiple_choice"));
            assertEquals(2, count(dto, "typing"));
            assertEquals(4, count(dto, "word_blocks"));
            assertEquals(2, dto.questions().stream().filter(q -> q.type().equals("word_blocks") && q.audio() != null).count());
            // pytania w jezyku zrodlowym kursu (hiszpanski), poza dwoma ze sluchu
            assertEquals(6, dto.questions().stream().map(QuestionDto::question).filter(q -> q.startsWith("Frase"))
                    .distinct().count());
        }
    }

    @Test
    void blocksContainSentenceWordsAndDistractors() {
        for (QuestionDto q : questions(true, 3).questions()) {
            if (q.type().equals("word_blocks")) {
                assertTrue(q.blocks().containsAll(q.correctOrder()));
                assertEquals(q.correctOrder().size() + 2, q.blocks().size());
                assertFalse(q.correctOrder().contains("?"));
            }
            if (q.type().equals("multiple_choice")) {
                assertEquals(4, q.options().stream().distinct().count());
                assertTrue(q.options().contains(q.correct().asText()));
                assertTrue(q.optionAudio().stream().allMatch(a -> a.startsWith("/media/fr/tts/")));
            }
            if (q.type().equals("typing")) { // najkrotsze zdania
                assertTrue(SentenceLessons.words(q.correct().get(0).asText()).size() <= 4);
            }
        }
    }

    @Test
    void withoutRecordingsNoListening() {
        LessonDto dto = questions(false, 1);
        assertEquals(8, dto.questions().size());
        dto.questions().forEach(q -> assertNull(q.audio()));
    }

    @Test
    void wordsWithoutOuterPunctuation() {
        assertEquals(List.of("Comment", "tu", "t'appelles"), SentenceLessons.words("Comment tu t’appelles ?"));
        assertEquals(List.of("Cómo", "estás"), SentenceLessons.words("¿Cómo estás?"));
    }

    private static long count(LessonDto dto, String type) {
        return dto.questions().stream().filter(q -> q.type().equals(type)).count();
    }
}
