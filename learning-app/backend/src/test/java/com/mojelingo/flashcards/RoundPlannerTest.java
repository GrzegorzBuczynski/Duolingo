package com.mojelingo.flashcards;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

import com.mojelingo.content.dto.CardDto;

class RoundPlannerTest {

    // talia n kart o id c1..cN
    private static List<CardDto> deck(int n) {
        return IntStream.rangeClosed(1, n).mapToObj(i -> new CardDto("c" + i, "a" + i, "b" + i, null, null)).toList();
    }

    private static FlashcardState st(String id, int box, int lastRound, boolean excluded) {
        FlashcardState s = FlashcardState.fresh(null, "d", id);
        s.setBox(box);
        s.setLastRound(lastRound);
        s.setExcluded(excluded);
        return s;
    }

    private static Map<String, FlashcardState> states(FlashcardState... list) {
        Map<String, FlashcardState> map = new HashMap<>();
        for (FlashcardState s : list) {
            map.put(s.getCardId(), s);
        }
        return map;
    }

    private static List<String> ids(List<CardDto> cards) {
        return cards.stream().map(CardDto::id).toList();
    }

    @Test
    void firstRoundRefillsEmptyFirstBox() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(30), states(), 1, 20);
        assertEquals(1, plan.round());
        assertEquals(20, plan.refill().size());
        assertEquals("c1", plan.refill().get(0).id());
        assertEquals("c20", plan.refill().get(19).id());
        assertTrue(plan.queue().isEmpty());
        assertEquals(20, plan.remaining());
    }

    @Test
    void refillOnlyUpToCapacity() {
        Map<String, FlashcardState> sts = states(st("c1", 1, 0, false), st("c2", 1, 0, false),
                st("c3", 1, 0, false), st("c4", 1, 0, false), st("c5", 1, 0, false));
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(30), sts, 1, 8);
        assertEquals(List.of("c6", "c7", "c8"), ids(plan.refill()));
        assertEquals(List.of("c1", "c2", "c3", "c4", "c5"), ids(plan.queue()));
    }

    @Test
    void excludedDoNotTakeCapacity() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(5), states(st("c1", 1, 0, true)), 1, 2);
        assertEquals(List.of("c2", "c3"), ids(plan.refill()));
    }

    @Test
    void queueOrderedByBoxThenDeckOrder() {
        Map<String, FlashcardState> sts = states(st("c3", 2, 0, false), st("c1", 1, 0, false),
                st("c2", 2, 0, false), st("c4", 1, 0, false));
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(4), sts, 2, 2);
        assertEquals(2, plan.round());
        assertTrue(plan.refill().isEmpty());
        assertEquals(List.of("c1", "c4", "c2", "c3"), ids(plan.queue()));
    }

    @Test
    void boxNotDueIsSkipped() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(2), states(st("c1", 2, 0, false), st("c2", 1, 0, false)), 1, 1);
        assertEquals(1, plan.round());
        assertEquals(List.of("c2"), ids(plan.queue()));
    }

    @Test
    void cardsShownInRoundAreSkipped() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(2), states(st("c1", 1, 3, false), st("c2", 1, 2, false)), 3, 2);
        assertEquals(3, plan.round());
        assertTrue(plan.refill().isEmpty());
        assertEquals(List.of("c2"), ids(plan.queue()));
    }

    @Test
    void finishedRoundAdvancesAndRefills() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(10), states(st("c1", 1, 3, false), st("c2", 2, 3, false)), 3, 5);
        assertEquals(4, plan.round());
        assertEquals(List.of("c3", "c4", "c5", "c6"), ids(plan.refill()));
        // przebieg 4 obejmuje K1, K2, K3
        assertEquals(List.of("c1", "c2"), ids(plan.queue()));
        assertEquals(6, plan.remaining());
    }

    @Test
    void emptyRoundSkipsToNextWithCards() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(2), states(st("c1", 2, 0, false), st("c2", 3, 0, false)), 1, 5);
        assertEquals(2, plan.round());
        assertTrue(plan.refill().isEmpty());
        assertEquals(List.of("c1"), ids(plan.queue()));
    }

    @Test
    void nothingToLearn() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(2), states(st("c1", 1, 0, true), st("c2", 1, 0, true)), 1, 5);
        assertEquals(1, plan.round());
        assertTrue(plan.queue().isEmpty());
        assertTrue(plan.refill().isEmpty());
    }

    @Test
    void startedDetectsRoundByLastRound() {
        Map<String, FlashcardState> sts = states(st("c1", 1, 5, false));
        assertTrue(RoundPlanner.started(sts, 5));
        assertFalse(RoundPlanner.started(sts, 6));
    }
}
