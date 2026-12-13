package com.mojelingo.content;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import com.mojelingo.content.dto.CardDto;
import com.mojelingo.content.dto.DeckDto;
import com.mojelingo.content.dto.VocabSetDto;

/**
 * Talie kursu slownictwa: jedna na kategorie zestawu. Karta = pojecie, ktore ma tekst w obu jezykach pary
 * (przod - jezyk zrodlowy, tyl - jezyk nauki). ID karty = ID pojecia, wiec postep jest wspolny dla
 * calego zestawu w obrebie kursu, a nowa para jezykow nie wymaga zmian w danych.
 */
final class VocabDeckBuilder {

    /** Gotowa talia z ID (unikalnym globalnie) i tytulem do listy talii. */
    record VocabDeck(String id, String title, DeckDto deck) {
    }

    private VocabDeckBuilder() {
    }

    static List<VocabDeck> build(String courseId, String sourceLang, String lang, VocabSetDto set, String mediaBaseUrl) {
        List<VocabDeck> decks = new ArrayList<>();
        for (VocabSetDto.Category category : set.categories()) {
            List<CardDto> cards = set.concepts().stream()
                    .filter(c -> c.category().equals(category.id()))
                    .filter(c -> c.text().containsKey(sourceLang) && c.text().containsKey(lang))
                    .map(c -> new CardDto(c.id(), c.text().get(sourceLang), c.text().get(lang),
                            audioUrl(c.audio(), sourceLang, mediaBaseUrl), audioUrl(c.audio(), lang, mediaBaseUrl)))
                    .toList();
            if (cards.isEmpty()) {
                continue;
            }
            String title = category.names().getOrDefault("pl", category.id());
            decks.add(new VocabDeck(courseId + "-" + set.id() + "-" + category.id(), title,
                    new DeckDto(title, sourceLang, lang, cards)));
        }
        return decks;
    }

    private static String audioUrl(Map<String, String> audio, String lang, String mediaBaseUrl) {
        if (audio == null || !audio.containsKey(lang)) {
            return null;
        }
        return mediaBaseUrl + audio.get(lang);
    }
}
