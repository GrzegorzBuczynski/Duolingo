package com.mojelingo.content;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.mojelingo.content.dto.CardDto;
import com.mojelingo.content.dto.VocabSetDto;

class VocabDeckBuilderTest {

    private static VocabSetDto.Concept concept(String id, String cat, String level, String pl, String fr) {
        return new VocabSetDto.Concept(id, cat, level, Map.of("pl", pl, "fr", fr));
    }

    private static final VocabSetDto SET = new VocabSetDto("s", List.of("pl", "fr"),
            List.of(new VocabSetDto.Category("01", Map.of("pl", "Dom"), "A1"),
                    new VocabSetDto.Category("02", Map.of("pl", "Praca"), "A2")),
            List.of(concept("c1", "01", "A1", "dom", "la maison"),
                    concept("c2", "01", "B1", "parapet", "le rebord"),
                    concept("c3", "01", "A1", "okno", "la fenêtre"),
                    concept("c4", "02", "A1", "praca", "le travail"),
                    concept("c5", "02", "A2", "biuro", "le bureau"),
                    // duplikat karty z kategorii 01 (ten sam tyl i przod) - pomijany jak przed podzialem
                    concept("c6", "02", "A2", "dom", "la maison")));

    @Test
    void categorySplitByLevelHomeKeepsId() {
        List<VocabDeckBuilder.VocabDeck> decks = VocabDeckBuilder.build("k", "pl", "fr", SET, List.of());
        assertEquals(List.of("k-s-01", "k-s-01-b1", "k-s-02-a1", "k-s-02"),
                decks.stream().map(VocabDeckBuilder.VocabDeck::id).toList());
        assertEquals(List.of("A1", "B1", "A1", "A2"), decks.stream().map(VocabDeckBuilder.VocabDeck::level).toList());
        assertEquals(List.of("s/01@A1", "s/01"), decks.get(0).refs());
        assertEquals(List.of("s/01@B1"), decks.get(1).refs());
        assertEquals(List.of("c1", "c3"), decks.get(0).deck().cards().stream().map(CardDto::id).toList());
        assertEquals(List.of("c5"), decks.get(3).deck().cards().stream().map(CardDto::id).toList());
        assertEquals("Dom", decks.get(1).title());
    }

    @Test
    void olderConceptWinsOverIdenticalAddedLater() {
        VocabSetDto set = new VocabSetDto("s", List.of("pl", "fr"),
                List.of(new VocabSetDto.Category("01", Map.of("pl", "Dom"), "A1"),
                        new VocabSetDto.Category("02", Map.of("pl", "Praca"), "A1")),
                List.of(concept("s1n0001", "01", "A1", "patelnia", "la poêle"),
                        concept("s1n0002", "01", "A1", "okno", "la fenêtre"),
                        concept("s1e1033", "02", "A1", "patelnia", "la poêle"))); // dalsza kategoria, starsze ID
        List<VocabDeckBuilder.VocabDeck> decks = VocabDeckBuilder.build("k", "pl", "fr", set, List.of());
        assertEquals(List.of("s1n0002"), decks.get(0).deck().cards().stream().map(CardDto::id).toList());
        assertEquals(List.of("s1e1033"), decks.get(1).deck().cards().stream().map(CardDto::id).toList());
    }

    @Test
    void onlyIdenticalWholeCardIsDuplicate() {
        VocabSetDto set = new VocabSetDto("s", List.of("pl", "fr"),
                List.of(new VocabSetDto.Category("01", Map.of("pl", "Dom"), "A1")),
                List.of(concept("c1", "01", "A1", "półka, regał", "l’étagère"),
                        concept("c2", "01", "A1", "półka (na książki)", "l’étagère"), // wspolne slowo - zostaje
                        concept("c3", "01", "A1", "Półka,  regał", "l’étagère."), // ta sama cala karta - pomijana
                        concept("c4", "01", "A1", "okno", "la fenêtre"))); // jest juz w talii z pliku
        List<CardDto> existing = List.of(new CardDto("f1", "okno", "la fenêtre", null, null));
        List<VocabDeckBuilder.VocabDeck> decks = VocabDeckBuilder.build("k", "pl", "fr", set, existing);
        assertEquals(List.of("c1", "c2"), decks.get(0).deck().cards().stream().map(CardDto::id).toList());
    }
}
