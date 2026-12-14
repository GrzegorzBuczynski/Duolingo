package com.mojelingo.content;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.mojelingo.content.dto.StoryDto;
import com.mojelingo.content.dto.VerbDto;
import com.mojelingo.content.dto.VerbFileDto;
import com.mojelingo.content.dto.VerbSummary;

class VerbServiceTest {

    private static final List<VerbCatalog.TenseName> TENSES = List.of(
            new VerbCatalog.TenseName("PAST", "Passé composé", "przeszły"),
            new VerbCatalog.TenseName("PRES", "Présent", "teraźniejszy"),
            new VerbCatalog.TenseName("CONT", "En train de", "nie ma go w pliku"));

    private static final VerbFileDto FILE = new VerbFileDto("v1", "A1",
            Map.of("pl", "padać", "es", "llover", "fr", "pleuvoir"),
            Map.of("fr", Map.of("PAST", List.of("", "", "il|a plu", "", "", ""), "PRES", List.of("j'|ai", "tu|as")),
                    "es", Map.of("PAST", List.of("", "", "|llovió", "", "", ""), "PRES", List.of("yo|tengo", "tú|tienes")),
                    "pl", Map.of("PAST", List.of("", "", "padał / padała", "", "", ""))),
            Map.of("PAST", Map.of("fr", "Il a plu.", "es", "Llovió.", "pl", "Padało.")),
            Map.of("fr", Map.of("PAST", List.of(Map.of("fr", "Hier, il a plu.", "pl", "Wczoraj padało.")))),
            Map.of("fr", Map.of("plu", Map.of("pl", "padało", "es", "llovido"))),
            Map.of("fr", Map.of("a plu", "fr/tts/1.m4a", "Il a plu.", "fr/tts/2.m4a", "plu", "fr/tts/3.m4a")));

    private static VerbDto verb(String source) {
        return VerbService.assemble(FILE, new VerbSummary("v1", "A1", "pleuvoir", "x"), "fr", source, TENSES, "/media/");
    }

    @Test
    void rowsWithEquivalentsOfTheSourceLanguage() {
        VerbDto dto = verb("es");
        assertEquals(List.of("PAST", "PRES"), dto.tenses().stream().map(VerbDto.Tense::slot).toList());
        assertEquals(List.of(new VerbDto.Row("il", "a plu", "llovió", "/media/fr/tts/1.m4a")), dto.tenses().get(0).rows());
        assertEquals(List.of(new VerbDto.Row("j'", "ai", "yo tengo", null), new VerbDto.Row("tu", "as", "tú tienes", null)),
                dto.tenses().get(1).rows());
        assertEquals(List.of(), dto.tenses().get(1).examples());
        assertEquals(1, dto.tenses().get(0).examples().size(), "zdanie bez tlumaczenia na jezyk zrodlowy odpada");
    }

    @Test
    void exampleAndGlossaryInTheSourceLanguage() {
        VerbDto dto = verb("pl");
        assertEquals(List.of(new StoryDto.Sentence("Il a plu.", "Padało.", "/media/fr/tts/2.m4a", null),
                new StoryDto.Sentence("Hier, il a plu.", "Wczoraj padało.", null, null)), dto.tenses().get(0).examples());
        assertEquals(new StoryDto.Gloss("padało", "/media/fr/tts/3.m4a", null), dto.glossary().get("plu"));
        assertEquals("padał / padała", dto.tenses().get(0).rows().get(0).source());
    }

    @Test
    void listHasEachInfinitiveOnceFromTheLowestLevel() {
        List<Map<String, String>> verbs = List.of(
                Map.of("id", "b", "level", "B1", "pl", "chcieć", "en", "to want", "fr", "vouloir"),
                Map.of("id", "a", "level", "A1", "pl", "pragnąć", "en", "To want", "fr", "désirer"),
                Map.of("id", "c", "level", "A2", "pl", "cumplir", "es", "cumplir"));
        assertEquals(List.of(new VerbSummary("a", "A1", "To want", "pragnąć")), VerbCatalog.pair(verbs, "en", "pl"));
        assertEquals(2, VerbCatalog.pair(verbs, "fr", "en").size());
    }
}
