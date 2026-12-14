package com.mojelingo.content.dto;

import java.util.List;
import java.util.Map;

/**
 * Opowiesc do czytania ze sluchaniem (content/<kurs>/stories/<id>.json, nagrania: tools/tts.js).
 * glossary: klucz slowa (male litery, bez interpunkcji na brzegach) -> tlumaczenie i nagranie.
 * audio/audioSlow w pliku to sciezki w media/; w API - pelne adresy (albo null, gdy brak nagrania).
 */
/** level - poziom CEFR (A1...C1), ten sam co poziom kolektorow slow. */
public record StoryDto(
        String id,
        String title,
        String lang,
        String level,
        List<Sentence> sentences,
        Map<String, Gloss> glossary) {

    public record Sentence(String text, String translation, String audio, String audioSlow) {
    }

    /** verb - ID czasownika (content/verbs), gdy slowo jest jego forma w tej opowiesci: przycisk odmiany w dymku. */
    public record Gloss(String t, String audio, String verb) {
    }
}
