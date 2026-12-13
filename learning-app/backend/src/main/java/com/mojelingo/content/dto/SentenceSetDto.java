package com.mojelingo.content.dto;

import java.util.List;
import java.util.Map;

/**
 * Zdania jednego poziomu (content/sentences/&lt;poziom&gt;.json, tools/sentences.js), wspolne dla wszystkich kursow.
 * Kurs bierze z kazdego zdania dwa jezyki: zrodlowy (pytanie) i uczony (odpowiedz).
 */
public record SentenceSetDto(String level, List<Lesson> lessons) {

    /** id stale ("a1-01") - po nim zapisuje sie postep lekcji. */
    public record Lesson(String id, String title, List<Sentence> sentences) {
    }

    /** audio: jezyk -> plik nagrania wzgledem katalogu media (null albo brak jezyka = bez nagrania). */
    public record Sentence(String pl, String en, String es, String fr, Map<String, String> audio) {

        public String text(String lang) {
            return switch (lang) {
                case "pl" -> pl;
                case "en" -> en;
                case "es" -> es;
                case "fr" -> fr;
                default -> null;
            };
        }

        public String audio(String lang) {
            return audio == null ? null : audio.get(lang);
        }
    }
}
