package com.mojelingo.flashcards;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.mojelingo.content.dto.CardDto;
import com.mojelingo.content.dto.DeckDto;

/** Stany kursu zawezone do kart jednej talii (stany kart spoza talii albo usunietych z tresci sa pomijane). */
final class DeckStates {

    private DeckStates() {
    }

    static Map<String, FlashcardState> of(DeckDto deck, Collection<FlashcardState> courseStates) {
        Set<String> ids = deck.cards().stream().map(CardDto::id).collect(Collectors.toSet());
        return courseStates.stream()
                .filter(s -> ids.contains(s.getCardId()))
                .collect(Collectors.toMap(FlashcardState::getCardId, Function.identity(), (a, b) -> a,
                        LinkedHashMap::new));
    }

    static Map<String, RoundPlanner.CardState> snapshot(Map<String, FlashcardState> states) {
        return states.entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> RoundPlanner.CardState.of(e.getValue())));
    }
}
