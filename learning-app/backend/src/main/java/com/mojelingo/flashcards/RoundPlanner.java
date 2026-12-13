package com.mojelingo.flashcards;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.mojelingo.content.dto.CardDto;

/**
 * Czysta logika przebiegow (bez bazy) - wspolna dla sesji i statystyk.
 * Stan karty jest wspolny dla kursu (kolektor i jego podgrupy to te same karty), a przebiegi
 * sa liczone osobno dla kazdej talii: karta jest "pokazana w przebiegu r talii D", gdy ostatnio
 * pokazano ja w talii D w przebiegu r. Przebieg "rozpoczety" = co najmniej jedna taka karta.
 */
final class RoundPlanner {

    /** Migawka stanu karty; deckId - talia, w ktorej karte ostatnio pokazano. */
    record CardState(String deckId, int box, int lastRound, boolean excluded) {

        static CardState of(FlashcardState s) {
            return new CardState(s.getDeckId(), s.getBox(), s.getLastRound(), s.isExcluded());
        }

        static CardState fresh(String deckId) {
            return new CardState(deckId, 1, 0, false);
        }

        boolean shownIn(String deck, int round) {
            return lastRound == round && deck.equals(deckId);
        }
    }

    /**
     * round - przebieg do pokazania (przy planAhead: ostatni z dolaczonych); refill - nowe karty do wlozenia
     * do K1; cards - karty do pokazania po kolei (z dopelnieniem).
     */
    record Plan(int round, List<CardDto> refill, List<CardDto> cards) {

        int remaining() {
            return cards.size();
        }
    }

    private RoundPlanner() {
    }

    /**
     * Ukonczony przebieg -> nastepny. Nierozpoczety przebieg dopelnia K1 do pojemnosci;
     * gdy nie ma czego dopelniac, a przebieg bylby pusty - przeskok do najblizszego niepustego
     * (np. K1 pusty, a K2 dopiero w nastepnym). states - tylko karty tej talii.
     */
    static Plan plan(List<CardDto> cards, Map<String, CardState> states, String deckId, int round, int capacity) {
        int r = round;
        if (started(states, deckId, r) && queue(cards, states, deckId, r).isEmpty()) {
            r++;
        }
        if (started(states, deckId, r)) {
            return new Plan(r, List.of(), queue(cards, states, deckId, r));
        }
        List<CardDto> refill = refill(cards, states, capacity);
        if (refill.isEmpty()) {
            for (int skip = 0; skip < 1 << (BoxPolicy.BOXES - 1); skip++) {
                if (!queue(cards, states, deckId, r + skip).isEmpty()) {
                    r += skip;
                    break;
                }
            }
        }
        Map<String, CardState> withRefill = new HashMap<>(states);
        refill.forEach(c -> withRefill.put(c.id(), CardState.fresh(deckId)));
        return new Plan(r, refill, queue(cards, withRefill, deckId, r));
    }

    /**
     * Jak plan, ale gdy w biezacym przebiegu zostalo mniej niz min kart (np. 1 karta, a Pary potrzebuja
     * zestawu), dolacza nastepny przebieg - jakby pozostale karty juz pokazano. Bez powtorzen kart.
     */
    static Plan planAhead(List<CardDto> cards, Map<String, CardState> states, String deckId, int round,
            int capacity, int min) {
        Plan first = plan(cards, states, deckId, round, capacity);
        if (first.remaining() == 0 || first.remaining() >= min) {
            return first;
        }
        Map<String, CardState> view = new HashMap<>(states);
        for (CardDto c : first.cards()) {
            CardState s = view.getOrDefault(c.id(), CardState.fresh(deckId));
            view.put(c.id(), new CardState(deckId, s.box(), first.round(), s.excluded()));
        }
        Plan next = plan(cards, view, deckId, first.round(), capacity);
        if (next.round() == first.round()) {
            return first;
        }
        Set<String> taken = new HashSet<>();
        first.cards().forEach(c -> taken.add(c.id()));
        List<CardDto> all = new ArrayList<>(first.cards());
        next.cards().stream().filter(c -> taken.add(c.id())).forEach(all::add);
        if (all.size() == first.remaining()) {
            return first;
        }
        List<CardDto> refill = new ArrayList<>(first.refill());
        refill.addAll(next.refill());
        return new Plan(next.round(), refill, all);
    }

    static boolean started(Map<String, CardState> states, String deckId, int round) {
        return states.values().stream().anyMatch(s -> s.shownIn(deckId, round));
    }

    /** Karty przebiegu jeszcze nie pokazane w nim: kontenerami rosnaco, w kontenerze kolejnosc talii. */
    static List<CardDto> queue(List<CardDto> cards, Map<String, CardState> states, String deckId, int round) {
        return cards.stream()
                .filter(c -> {
                    CardState s = states.get(c.id());
                    return s != null && !s.excluded() && !s.shownIn(deckId, round)
                            && BoxPolicy.isDue(s.box(), round);
                })
                .sorted(Comparator.comparingInt(c -> states.get(c.id()).box()))
                .toList();
    }

    /** Nowe karty (bez stanu) w kolejnosci talii, tyle ile brakuje do pojemnosci K1. */
    static List<CardDto> refill(List<CardDto> cards, Map<String, CardState> states, int capacity) {
        long inFirst = states.values().stream().filter(s -> !s.excluded() && s.box() == 1).count();
        long free = Math.max(0, capacity - inFirst);
        return cards.stream().filter(c -> !states.containsKey(c.id())).limit(free).toList();
    }
}
