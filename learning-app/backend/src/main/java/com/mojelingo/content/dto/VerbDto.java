package com.mojelingo.content.dto;

import java.util.List;
import java.util.Map;

/**
 * Czasownik kursu: odmiana w czasach jezyka nauki (od przeszlosci do przyszlosci), przy kazdej formie odpowiednik
 * w jezyku zrodlowym, przyklady do czasu (moze nie byc zadnego) i slowniczek przykladow (jak w opowiesci).
 */
public record VerbDto(
        String id,
        String lang,
        String level,
        String text,
        String translation,
        String audio,
        List<Tense> tenses,
        Map<String, StoryDto.Gloss> glossary) {

    /** slot - znaczenie czasu wspolne dla jezykow ("PRES" - terazniejszy, od niego zaczyna sie widok). */
    public record Tense(String slot, String name, String label, List<Row> rows, List<StoryDto.Sentence> examples) {
    }

    public record Row(String pronoun, String form, String source, String audio) {
    }
}
