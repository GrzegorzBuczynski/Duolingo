package com.mojelingo.flashcards;

import java.util.Comparator;
import java.util.List;
import java.util.Map;

import com.mojelingo.content.dto.CardDto;

/**
 * Czysta logika przebiegow (bez bazy) - wspolna dla sesji i statystyk.
 * Przebieg "rozpoczety" = co najmniej jedna karta ma last_round == numer przebiegu.
 */
final class RoundPlanner {

    /** round - przebieg do pokazania; refill - nowe karty do wlozenia do K1 na jego starcie. */
    record Plan(int round, List<CardDto> refill, List<CardDto> queue) {

        int remaining() {
            return refill.size() + queue.size();
        }
    }

    private RoundPlanner() {
    }

    /**
     * Ukonczony przebieg -> nastepny. Nierozpoczety przebieg dopelnia K1 do pojemnosci;
     * gdy nie ma czego dopelniac, a przebieg bylby pusty - przeskok do najblizszego niepustego
     * (np. K1 pusty, a K2 dopiero w nastepnym).
     */
    static Plan plan(List<CardDto> cards, Map<String, FlashcardState> states, int round, int capacity) {
        int r = round;
        if (started(states, r) && queue(cards, states, r).isEmpty()) {
            r++;
        }
        if (started(states, r)) {
            return new Plan(r, List.of(), queue(cards, states, r));
        }
        List<CardDto> refill = refill(cards, states, capacity);
        if (refill.isEmpty()) {
            for (int skip = 0; skip < 1 << (BoxPolicy.BOXES - 1); skip++) {
                if (!queue(cards, states, r + skip).isEmpty()) {
                    r += skip;
                    break;
                }
            }
        }
        return new Plan(r, refill, queue(cards, states, r));
    }

    static boolean started(Map<String, FlashcardState> states, int round) {
        return states.values().stream().anyMatch(s -> s.getLastRound() == round);
    }

    /** Karty przebiegu jeszcze nie pokazane w nim: kontenerami rosnaco, w kontenerze kolejnosc talii. */
    static List<CardDto> queue(List<CardDto> cards, Map<String, FlashcardState> states, int round) {
        return cards.stream()
                .filter(c -> {
                    FlashcardState s = states.get(c.id());
                    return s != null && !s.isExcluded() && s.getLastRound() != round
                            && BoxPolicy.isDue(s.getBox(), round);
                })
                .sorted(Comparator.comparingInt(c -> states.get(c.id()).getBox()))
                .toList();
    }

    /** Nowe karty (bez stanu) w kolejnosci talii, tyle ile brakuje do pojemnosci K1. */
    static List<CardDto> refill(List<CardDto> cards, Map<String, FlashcardState> states, int capacity) {
        long inFirst = states.values().stream().filter(s -> !s.isExcluded() && s.getBox() == 1).count();
        long free = Math.max(0, capacity - inFirst);
        return cards.stream().filter(c -> !states.containsKey(c.id())).limit(free).toList();
    }
}
