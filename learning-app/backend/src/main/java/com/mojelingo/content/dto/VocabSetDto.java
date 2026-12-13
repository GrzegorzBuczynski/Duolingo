package com.mojelingo.content.dto;

import java.util.List;
import java.util.Map;

/**
 * content/vocab/<set>.json (budowany przez tools/vocab.js): pojecia z tekstami w wielu jezykach
 * (nagrania kart - content/<kurs>/audio.json z tools/tts.js).
 * Kurs = para jezykow (sourceLang -> lang); talie powstaja z kategorii zestawu, osobno dla kazdego poziomu (level
 * pojecia, A1...C2). Category.level - poziom domowy: slowa tego poziomu sa w talii o ID kategorii.
 */
public record VocabSetDto(
        String id,
        List<String> languages,
        List<Category> categories,
        List<Concept> concepts) {

    public record Category(String id, Map<String, String> names, String level) {
    }

    public record Concept(String id, String category, String level, Map<String, String> text) {
    }
}
