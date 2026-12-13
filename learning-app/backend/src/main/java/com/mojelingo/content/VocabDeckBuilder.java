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
 * Talie kursu slownictwa: kategoria zestawu podzielona na poziomy (A1...C2) pojec - talia na kategorie i poziom.
 * ID talii: "<kurs>-<zestaw>-<kategoria>" dla poziomu domowego kategorii, "...-<kategoria>-<poziom>" (np. -b1)
 * dla pozostalych. Kolektor z poziomem bierze z kazdej swojej kategorii talie tego poziomu (ref "zestaw/NN@B1").
 * Karta = pojecie, ktore ma tekst w obu jezykach pary
 * (przod - jezyk zrodlowy, tyl - jezyk nauki). ID karty = ID pojecia, wiec postep jest wspolny dla
 * calego zestawu w obrebie kursu, a nowa para jezykow nie wymaga zmian w danych.
 * Rozne pojecia moga w danej parze jezykow dac te sama karte: ten sam tyl i wspolny wariant przodu
 * (np. "czas" i "pogoda" -> el tiempo|le temps, "pilka (mala)" i "pilka (duza)" -> ball); w kursie zostaje
 * wtedy pierwsza, kolejne sa pomijane (tak samo liczy tools/course.js).
 */
final class VocabDeckBuilder {

    /**
     * Gotowa talia z ID (unikalnym globalnie), tytulem do listy talii i poziomem; refs - odwolania z manifestow
     * kolektorow: "zestaw/NN@POZIOM" i - dla poziomu domowego - "zestaw/NN".
     */
    record VocabDeck(String id, String title, String level, List<String> refs, DeckDto deck) {
    }

    static final List<String> LEVELS = List.of("A1", "A2", "B1", "B2", "C1", "C2");

    private VocabDeckBuilder() {
    }

    static List<VocabDeck> build(String courseId, String sourceLang, String lang, VocabSetDto set) {
        List<VocabDeck> decks = new ArrayList<>();
        Map<String, Set<String>> seen = new HashMap<>();
        for (VocabSetDto.Category category : set.categories()) {
            // pominiecie duplikatow w kolejnosci pojec kategorii - jak przed podzialem na poziomy (te same karty w kursie)
            List<VocabSetDto.Concept> kept = set.concepts().stream()
                    .filter(c -> c.category().equals(category.id()))
                    .filter(c -> c.text().containsKey(sourceLang) && c.text().containsKey(lang))
                    .filter(c -> isNew(seen, c.text().get(sourceLang), c.text().get(lang)))
                    .toList();
            String title = category.names().getOrDefault("pl", category.id());
            String base = courseId + "-" + set.id() + "-" + category.id();
            String ref = set.id() + "/" + category.id();
            for (String level : LEVELS) {
                List<CardDto> cards = kept.stream()
                        .filter(c -> level.equals(c.level()))
                        .map(c -> new CardDto(c.id(), c.text().get(sourceLang), c.text().get(lang), null, null))
                        .toList();
                if (cards.isEmpty()) {
                    continue;
                }
                boolean home = level.equals(category.level());
                List<String> refs = home ? List.of(ref + "@" + level, ref) : List.of(ref + "@" + level);
                decks.add(new VocabDeck(home ? base : base + "-" + level.toLowerCase(Locale.ROOT), title, level, refs,
                        new DeckDto(title, sourceLang, lang, cards)));
            }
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

}
