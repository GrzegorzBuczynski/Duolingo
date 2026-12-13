package com.mojelingo.content.dto;

import java.util.List;
import java.util.Map;

/**
 * content/vocab/<set>.json (budowany przez tools/vocab.js): pojecia z tekstami w wielu jezykach i audio.
 * Kurs = para jezykow (sourceLang -> lang); talie powstaja z kategorii zestawu.
 */
public record VocabSetDto(
        String id,
        List<String> languages,
        List<Category> categories,
        List<Concept> concepts) {

    public record Category(String id, Map<String, String> names) {
    }

    public record Concept(String id, String category, Map<String, String> text, Map<String, String> audio) {
    }
}
