package com.mojelingo.content;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.QuestionDto;

/** Dokleja nagrania do pytan lekcji po tekscie obcego slowa: pary, wybor, sluchanie (lekcje z plikow) i kafelki. */
final class LessonAudio {

    private LessonAudio() {
    }

    /** Nagrania slow kafelkow; words: slowo malymi literami -> adres. */
    static LessonDto withBlocks(LessonDto lesson, Map<String, String> words) {
        return new LessonDto(lesson.lessonTitle(), lesson.questions().stream()
                .map(q -> "word_blocks".equals(q.type()) ? withBlocks(q, words) : q).toList());
    }

    private static QuestionDto withBlocks(QuestionDto q, Map<String, String> words) {
        List<String> blockAudio = q.blocks().stream()
                .map(b -> words.get(b.replace('’', '\'').toLowerCase(Locale.ROOT))).toList();
        return new QuestionDto(q.type(), q.question(), q.options(), q.correct(), q.blocks(), q.pairs(), q.word(),
                q.correctOrder(), q.prompt(), q.audio(), q.lang(), q.pairAudio(), q.optionAudio(), blockAudio, q.translation());
    }

    /** urls: obcy tekst -> adres nagrania. Pytanie, ktore ma juz nagranie, i teksty bez nagrania zostaja bez zmian. */
    static LessonDto apply(LessonDto lesson, Map<String, String> urls, String lang) {
        return new LessonDto(lesson.lessonTitle(), lesson.questions().stream().map(q -> apply(q, urls, lang)).toList());
    }

    private static QuestionDto apply(QuestionDto q, Map<String, String> urls, String lang) {
        String audio = q.audio();
        String language = q.lang();
        List<List<String>> pairAudio = q.pairAudio();
        List<String> optionAudio = q.optionAudio();
        if ("listening".equals(q.type()) && audio == null && urls.containsKey(q.word())) {
            audio = urls.get(q.word());
            language = lang;
        } else if ("matching".equals(q.type()) && pairAudio == null) {
            pairAudio = q.pairs().stream().map(p -> Arrays.asList(null, urls.get(p.get(1)))).toList();
        } else if ("multiple_choice".equals(q.type()) && optionAudio == null) {
            // bez kompletu (np. odpowiedzi po polsku, gramatyka) - cisza, zeby nagranie nie zdradzalo odpowiedzi
            List<String> found = q.options().stream().map(urls::get).toList();
            optionAudio = found.stream().allMatch(Objects::nonNull) ? found : null;
        }
        return new QuestionDto(q.type(), q.question(), q.options(), q.correct(), q.blocks(), q.pairs(), q.word(),
                q.correctOrder(), q.prompt(), audio, language, pairAudio, optionAudio, q.blockAudio(), q.translation());
    }
}
