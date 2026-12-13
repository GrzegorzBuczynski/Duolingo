package com.mojelingo.content;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import com.mojelingo.content.dto.CardDto;
import com.mojelingo.content.dto.DeckDto;
import com.mojelingo.content.dto.VocabSetDto;

/**
 * Talie kursu slownictwa: jedna na kategorie zestawu. Karta = pojecie, ktore ma tekst w obu jezykach pary
 * (przod - jezyk zrodlowy, tyl - jezyk nauki). ID karty = ID pojecia, wiec postep jest wspolny dla
 * calego zestawu w obrebie kursu, a nowa para jezykow nie wymaga zmian w danych.
 * Rozne pojecia moga w danej parze jezykow dac te sama karte: ten sam tyl i wspolny wariant przodu
 * (np. "czas" i "pogoda" -> el tiempo|le temps, "pilka (mala)" i "pilka (duza)" -> ball); w kursie zostaje
 * wtedy pierwsza, kolejne sa pomijane (tak samo liczy tools/course.js).
 */
final class VocabDeckBuilder {

    /** Gotowa talia z ID (unikalnym globalnie) i tytulem do listy talii. */
    record VocabDeck(String id, String title, DeckDto deck) {
    }

    private VocabDeckBuilder() {
    }

    static List<VocabDeck> build(String courseId, String sourceLang, String lang, VocabSetDto set, String mediaBaseUrl) {
        List<VocabDeck> decks = new ArrayList<>();
        Map<String, Set<String>> seen = new HashMap<>();
        for (VocabSetDto.Category category : set.categories()) {
            List<CardDto> cards = set.concepts().stream()
                    .filter(c -> c.category().equals(category.id()))
                    .filter(c -> c.text().containsKey(sourceLang) && c.text().containsKey(lang))
                    .filter(c -> isNew(seen, c.text().get(sourceLang), c.text().get(lang)))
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

    /** seen: tyl -> warianty przodow kart juz w kursie. Karta nowa, gdy jej przod nie ma z nimi wspolnego wariantu. */
    private static boolean isNew(Map<String, Set<String>> seen, String front, String back) {
        Set<String> fronts = seen.computeIfAbsent(backKey(back), k -> new HashSet<>());
        List<String> own = variants(front);
        if (own.stream().anyMatch(fronts::contains)) {
            return false;
        }
        fronts.addAll(own);
        return true;
    }

    /** Porownanie tekstow kart: male litery, pojedyncze spacje, bez koncowej interpunkcji. */
    static String key(String text) {
        return text.strip().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").replaceAll("[.!?;:,]+$", "");
    }

    /** Tyl karty bez angielskiego "to " przed bezokolicznikiem ("to ask" = "ask"). */
    static String backKey(String text) {
        return key(text).replaceFirst("^to (?=\\p{L})", "");
    }

    /** Warianty tekstu: "a, b" / "a / b" / "a; b", bez dopiskow w nawiasach. */
    static List<String> variants(String text) {
        return Arrays.stream(key(text).replaceAll("\\([^)]*\\)", " ").split("[,/;]"))
                .map(v -> backKey(v.strip().replaceAll("\\s+", " ")))
                .filter(v -> !v.isEmpty())
                .toList();
    }

    private static String audioUrl(Map<String, String> audio, String lang, String mediaBaseUrl) {
        if (audio == null || !audio.containsKey(lang)) {
            return null;
        }
        return mediaBaseUrl + audio.get(lang);
    }
}
