package com.mojelingo.content;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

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
 * Rozne pojecia moga w danej parze jezykow dac te sama karte - identyczny caly przod i tyl (np. "czas"
 * i "pogoda" -> el tiempo|le temps); w kursie zostaje wtedy starsza, kolejne sa pomijane, tak samo pojecia
 * identyczne z karta z talii z pliku (tak samo liczy tools/course.js).
 */
final class VocabDeckBuilder {

    /**
     * Gotowa talia z ID (unikalnym globalnie), tytulem do listy talii i poziomem; refs - odwolania z manifestow
     * kolektorow: "zestaw/NN@POZIOM" i - dla poziomu domowego - "zestaw/NN".
     */
    record VocabDeck(String id, String title, String level, List<String> refs, DeckDto deck) {
    }

    static final List<String> LEVELS = List.of("A1", "A2", "B1", "B2", "C1", "C2");

    private static final Pattern ADDED_ID = Pattern.compile("n(\\d+)$");

    private VocabDeckBuilder() {
    }

    /** existing - karty kursu z talii z plikow; maja pierwszenstwo przed identycznymi kartami ze slownictwa. */
    static List<VocabDeck> build(String courseId, String sourceLang, String lang, VocabSetDto set,
            List<CardDto> existing) {
        List<VocabDeck> decks = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        existing.forEach(c -> seen.add(pairKey(c.front(), c.back())));
        // z identycznych kart zostaje starsze pojecie (postep uzytkownikow), niezaleznie od kolejnosci kategorii
        Set<String> keptIds = set.concepts().stream()
                .sorted(Comparator.comparingInt(c -> addedNo(c.id())))
                .filter(c -> c.text().containsKey(sourceLang) && c.text().containsKey(lang))
                .filter(c -> seen.add(pairKey(c.text().get(sourceLang), c.text().get(lang))))
                .map(VocabSetDto.Concept::id)
                .collect(Collectors.toSet());
        for (VocabSetDto.Category category : set.categories()) {
            List<VocabSetDto.Concept> kept = set.concepts().stream()
                    .filter(c -> c.category().equals(category.id()) && keptIds.contains(c.id()))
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

    /** Numer dopisania pojecia: ID nadane przez vocab.js build (s1n0001) - jego numer, starsze ID (s1e..., s1f...) - 0. */
    private static int addedNo(String id) {
        Matcher m = ADDED_ID.matcher(id);
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }

    /** Cala karta do porownan: duplikat = ten sam przod i ten sam tyl w calosci. */
    private static String pairKey(String front, String back) {
        return key(front) + "|" + backKey(back);
    }

    /** Porownanie tekstow kart: male litery, pojedyncze spacje, bez koncowej interpunkcji. */
    static String key(String text) {
        return text.strip().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").replaceAll("[.!?;:,]+$", "");
    }

    /** Tyl karty bez angielskiego "to " przed bezokolicznikiem ("to ask" = "ask"). */
    static String backKey(String text) {
        return key(text).replaceFirst("^to (?=\\p{L})", "");
    }

}
