package com.mojelingo.content.dto;

import java.util.List;
import java.util.Map;

/**
 * Plik czasownika content/verbs/items/<id>.json (tools/verbs.js build, nagrania: tools/tts.js verbs) - wszystkie jezyki naraz.
 * forms: jezyk -> slot czasu -> 6 osob; forma "zaimek|czasownik" (po polsku bez zaimka), "" - osoba, ktorej czasownik nie ma.
 * examples: slot -> jezyk -> zdanie; more: jezyk nauki -> slot -> dalsze zdania (jezyk -> zdanie); glossary: jezyk -> slowo -> jezyk -> tlumaczenie; audio: jezyk -> tekst -> plik.
 */
public record VerbFileDto(
        String id,
        String level,
        Map<String, String> texts,
        Map<String, Map<String, List<String>>> forms,
        Map<String, Map<String, String>> examples,
        Map<String, Map<String, List<Map<String, String>>>> more,
        Map<String, Map<String, Map<String, String>>> glossary,
        Map<String, Map<String, String>> audio) {
}
