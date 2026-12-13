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
import com.mojelingo.flashcards.RoundPlanner.CardState;

class RoundPlannerTest {

    private static final String D = "d";

    // talia n kart o id c1..cN
    private static List<CardDto> deck(int n) {
        return IntStream.rangeClosed(1, n).mapToObj(i -> new CardDto("c" + i, "a" + i, "b" + i, null, null)).toList();
    }

    private record S(String id, CardState state) {
    }

    private static S st(String id, int box, int lastRound, boolean excluded) {
        return new S(id, new CardState(D, box, lastRound, excluded));
    }

    private static S stIn(String deckId, String id, int box, int lastRound) {
        return new S(id, new CardState(deckId, box, lastRound, false));
    }

    private static Map<String, CardState> states(S... list) {
        Map<String, CardState> map = new HashMap<>();
        for (S s : list) {
            map.put(s.id(), s.state());
        }
        return map;
    }

    private static List<String> ids(List<CardDto> cards) {
        return cards.stream().map(CardDto::id).toList();
    }

    @Test
    void firstRoundRefillsEmptyFirstBox() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(30), states(), D, 1, 20);
        assertEquals(1, plan.round());
        assertEquals(20, plan.refill().size());
        assertEquals("c1", plan.refill().get(0).id());
        assertEquals("c20", plan.refill().get(19).id());
        assertEquals(ids(plan.refill()), ids(plan.cards()));
        assertEquals(20, plan.remaining());
    }

    @Test
    void refillOnlyUpToCapacity() {
        Map<String, CardState> sts = states(st("c1", 1, 0, false), st("c2", 1, 0, false),
                st("c3", 1, 0, false), st("c4", 1, 0, false), st("c5", 1, 0, false));
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(30), sts, D, 1, 8);
        assertEquals(List.of("c6", "c7", "c8"), ids(plan.refill()));
        assertEquals(List.of("c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"), ids(plan.cards()));
    }

    @Test
    void excludedDoNotTakeCapacity() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(5), states(st("c1", 1, 0, true)), D, 1, 2);
        assertEquals(List.of("c2", "c3"), ids(plan.refill()));
    }

    @Test
    void queueOrderedByBoxThenDeckOrder() {
        Map<String, CardState> sts = states(st("c3", 2, 0, false), st("c1", 1, 0, false),
                st("c2", 2, 0, false), st("c4", 1, 0, false));
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(4), sts, D, 2, 2);
        assertEquals(2, plan.round());
        assertTrue(plan.refill().isEmpty());
        assertEquals(List.of("c1", "c4", "c2", "c3"), ids(plan.cards()));
    }

    @Test
    void boxNotDueIsSkipped() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(2), states(st("c1", 2, 0, false), st("c2", 1, 0, false)), D,
                1, 1);
        assertEquals(1, plan.round());
        assertEquals(List.of("c2"), ids(plan.cards()));
    }

    @Test
    void cardsShownInRoundAreSkipped() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(2), states(st("c1", 1, 3, false), st("c2", 1, 2, false)), D,
                3, 2);
        assertEquals(3, plan.round());
        assertTrue(plan.refill().isEmpty());
        assertEquals(List.of("c2"), ids(plan.cards()));
    }

    @Test
    void finishedRoundAdvancesAndRefills() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(10), states(st("c1", 1, 3, false), st("c2", 2, 3, false)), D,
                3, 5);
        assertEquals(4, plan.round());
        assertEquals(List.of("c3", "c4", "c5", "c6"), ids(plan.refill()));
        // przebieg 4 obejmuje K1, K2, K3
        assertEquals(List.of("c1", "c3", "c4", "c5", "c6", "c2"), ids(plan.cards()));
        assertEquals(6, plan.remaining());
    }

    @Test
    void emptyRoundSkipsToNextWithCards() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(2), states(st("c1", 2, 0, false), st("c2", 3, 0, false)), D,
                1, 5);
        assertEquals(2, plan.round());
        assertTrue(plan.refill().isEmpty());
        assertEquals(List.of("c1"), ids(plan.cards()));
    }

    @Test
    void nothingToLearn() {
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(2), states(st("c1", 1, 0, true), st("c2", 1, 0, true)), D,
                1, 5);
        assertEquals(1, plan.round());
        assertTrue(plan.cards().isEmpty());
        assertTrue(plan.refill().isEmpty());
    }

    @Test
    void startedDetectsRoundByLastRoundInThisDeck() {
        Map<String, CardState> sts = states(st("c1", 1, 5, false), stIn("other", "c2", 1, 6));
        assertTrue(RoundPlanner.started(sts, D, 5));
        assertFalse(RoundPlanner.started(sts, D, 6));
    }

    @Test
    void cardShownInOtherDeckIsStillDueHere() {
        // c1 pokazana w przebiegu 3 kolektora - w podgrupie (przebieg 3) nadal do pokazania
        Map<String, CardState> sts = states(stIn("collector", "c1", 1, 3), st("c2", 1, 3, false));
        RoundPlanner.Plan plan = RoundPlanner.plan(deck(2), sts, D, 3, 2);
        assertEquals(3, plan.round());
        assertEquals(List.of("c1"), ids(plan.cards()));
    }

    @Test
    void planAheadJoinsNextRoundWhenFewCardsLeft() {
        // przebieg 2: K1 pusty, zostala 1 karta z K2 - Pary dostaja ja + przebieg 3 z dopelnionym K1
        Map<String, CardState> sts = states(st("c1", 2, 0, false), st("c2", 3, 2, false), st("c3", 3, 2, false));
        RoundPlanner.Plan plain = RoundPlanner.plan(deck(10), sts, D, 2, 4);
        assertEquals(List.of("c1"), ids(plain.cards()));

        RoundPlanner.Plan plan = RoundPlanner.planAhead(deck(10), sts, D, 2, 4, 5);
        assertEquals(3, plan.round());
        assertEquals(List.of("c4", "c5", "c6", "c7"), ids(plan.refill()));
        assertEquals(List.of("c1", "c4", "c5", "c6", "c7"), ids(plan.cards()));
    }

    @Test
    void planAheadKeepsRoundWhenEnoughCards() {
        RoundPlanner.Plan plan = RoundPlanner.planAhead(deck(30), states(), D, 1, 20, 5);
        assertEquals(1, plan.round());
        assertEquals(20, plan.remaining());
    }

    @Test
    void planAheadDoesNotRepeatCards() {
        // 2 karty w K1, brak nowych: nastepny przebieg mialby te same karty
        Map<String, CardState> sts = states(st("c1", 1, 0, false), st("c2", 1, 0, false));
        RoundPlanner.Plan plan = RoundPlanner.planAhead(deck(2), sts, D, 1, 5, 5);
        assertEquals(1, plan.round());
        assertEquals(List.of("c1", "c2"), ids(plan.cards()));
    }
}
