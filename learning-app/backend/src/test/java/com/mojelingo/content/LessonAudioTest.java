package com.mojelingo.content;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.mojelingo.content.dto.LessonDto;
import com.mojelingo.content.dto.QuestionDto;

class LessonAudioTest {

    private static final Map<String, String> URLS = Map.of("Monday", "/media/m.m4a", "Today", "/media/t.m4a",
            "Saturday", "/media/s.m4a", "A", "/media/a.m4a");

    private static QuestionDto question(String type, List<String> options, List<List<String>> pairs, String word) {
        return new QuestionDto(type, "?", options, null, null, pairs, word, null, null, null, null, null, null, null);
    }

    private static QuestionDto applied(QuestionDto q) {
        return LessonAudio.apply(new LessonDto("L", List.of(q)), URLS, "en").questions().get(0);
    }

    @Test
    void recordingsMatchedByText() {
        assertEquals(List.of(Arrays.asList(null, "/media/m.m4a"), Arrays.asList(null, null)),
                applied(question("matching", null, List.of(List.of("poniedziałek", "Monday"), List.of("x", "brak")), null)).pairAudio());
        assertEquals(List.of("/media/t.m4a", "/media/m.m4a"),
                applied(question("multiple_choice", List.of("Today", "Monday"), null, null)).optionAudio());
        QuestionDto listening = applied(question("listening", null, null, "Saturday"));
        assertEquals("/media/s.m4a", listening.audio());
        assertEquals("en", listening.lang());
    }

    @Test
    void blockWordsMatchedIgnoringCase() {
        QuestionDto q = new QuestionDto("word_blocks", "?", null, null, List.of("Je", "m’appelle", "Marco"), null, null,
                List.of("Je", "m’appelle", "Marco"), null, null, null, null, null, null);
        LessonDto dto = LessonAudio.withBlocks(new LessonDto("L", List.of(q)),
                Map.of("je", "/media/je.m4a", "m'appelle", "/media/ma.m4a"));
        assertEquals(Arrays.asList("/media/je.m4a", "/media/ma.m4a", null), dto.questions().get(0).blockAudio());
    }

    @Test
    void incompleteOptionsStaySilent() {
        assertNull(applied(question("multiple_choice", List.of("A", "An"), null, null)).optionAudio());
        assertNull(applied(question("listening", null, null, "inne")).audio());
    }
}
