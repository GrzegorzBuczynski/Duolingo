package com.mojelingo.content.dto;

import java.util.List;
import java.util.Optional;

import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * lang - jezyk nauki, sourceLang - jezyk, z ktorego sie uczymy (dla kursow slownictwa).
 * vocab - zestawy slownictwa (content/vocab/<set>.json); ich talie sa dopisywane do decks przy starcie.
 * collectors - nazwy manifestow kolektorow (content/collectors/<nazwa>.json); ich talie sa na poczatku decks.
 * stories - opowiesci do czytania ze sluchaniem i trybu Sluchanie (content/<kurs>/stories/<id>.json).
 * verbCount - ile czasownikow ma tryb Czasowniki (liczone przy starcie z content/verbs, nie ma go w course.json).
 */
public record CourseDto(
        String id,
        String name,
        String icon,
        String lang,
        String sourceLang,
        List<UnitDto> path,
        List<DeckSummary> decks,
        List<StorySummary> stories,
        int verbCount,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) List<String> vocab,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) List<String> collectors) {

    public Optional<LessonSummary> findLesson(String lessonId) {
        return path.stream()
                .flatMap(unit -> unit.lessons().stream())
                .filter(l -> l.id().equals(lessonId))
                .findFirst();
    }

    public boolean hasDeck(String deckId) {
        return decks.stream().anyMatch(d -> d.id().equals(deckId));
    }
}
