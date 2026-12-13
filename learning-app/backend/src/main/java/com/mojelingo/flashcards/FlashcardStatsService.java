package com.mojelingo.flashcards;

import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.mojelingo.content.ContentService;
import com.mojelingo.content.dto.CardDto;
import com.mojelingo.content.dto.CourseDto;
import com.mojelingo.content.dto.DeckDto;
import com.mojelingo.content.dto.DeckSummary;
import com.mojelingo.user.User;

/** Liczniki talii (kontenery, nowe, wyrzucone, najblizszy przebieg) i lista kart wyrzuconych. */
@Service
public class FlashcardStatsService {

    private final ContentService contentService;
    private final FlashcardStateRepository stateRepository;
    private final DeckProgressRepository progressRepository;

    public FlashcardStatsService(ContentService contentService, FlashcardStateRepository stateRepository,
            DeckProgressRepository progressRepository) {
        this.contentService = contentService;
        this.stateRepository = stateRepository;
        this.progressRepository = progressRepository;
    }

    public FlashcardStatsDto deckStats(User user, String courseId, String deckId, int capacity) {
        DeckDto deck = contentService.findDeck(courseId, deckId);
        int round = progressRepository.findByUserIdAndDeckId(user.getId(), deckId).map(DeckProgress::getRound)
                .orElse(1);
        return compute(deck, stateRepository.findByUserIdAndDeckId(user.getId(), deckId), round, capacity);
    }

    /** Statystyki wszystkich talii kursu dwoma zapytaniami - dla ekranu Nauka i listy talii. */
    public Map<String, FlashcardStatsDto> courseStats(User user, String courseId, int capacity) {
        CourseDto course = contentService.findCourse(courseId);
        List<String> deckIds = course.decks().stream().map(DeckSummary::id).toList();
        Map<String, List<FlashcardState>> byDeck = stateRepository.findByUserIdAndDeckIdIn(user.getId(), deckIds)
                .stream()
                .collect(Collectors.groupingBy(FlashcardState::getDeckId));
        Map<String, Integer> rounds = progressRepository.findByUserIdAndDeckIdIn(user.getId(), deckIds).stream()
                .collect(Collectors.toMap(DeckProgress::getDeckId, DeckProgress::getRound));
        Map<String, FlashcardStatsDto> result = new LinkedHashMap<>();
        for (String deckId : deckIds) {
            result.put(deckId, compute(contentService.findDeck(courseId, deckId),
                    byDeck.getOrDefault(deckId, List.of()), rounds.getOrDefault(deckId, 1), capacity));
        }
        return result;
    }

    public List<CardDto> excludedCards(User user, String courseId, String deckId) {
        DeckDto deck = contentService.findDeck(courseId, deckId);
        Set<String> excluded = stateRepository.findByUserIdAndDeckId(user.getId(), deckId).stream()
                .filter(FlashcardState::isExcluded)
                .map(FlashcardState::getCardId)
                .collect(Collectors.toSet());
        return deck.cards().stream().filter(c -> excluded.contains(c.id())).toList();
    }

    /** Stany kart usunietych z pliku talii sa pomijane. */
    private FlashcardStatsDto compute(DeckDto deck, List<FlashcardState> allStates, int round, int capacity) {
        Set<String> ids = deck.cards().stream().map(CardDto::id).collect(Collectors.toSet());
        Map<String, FlashcardState> states = allStates.stream()
                .filter(s -> ids.contains(s.getCardId()))
                .collect(Collectors.toMap(FlashcardState::getCardId, Function.identity()));
        Map<Integer, Integer> boxes = new HashMap<>();
        for (int box = 1; box <= BoxPolicy.BOXES; box++) {
            boxes.put(box, 0);
        }
        int excluded = 0;
        for (FlashcardState s : states.values()) {
            if (s.isExcluded()) {
                excluded++;
            } else {
                boxes.merge(s.getBox(), 1, Integer::sum);
            }
        }
        RoundPlanner.Plan plan = RoundPlanner.plan(deck.cards(), states, round, BoxPolicy.clampCapacity(capacity));
        Instant last = states.values().stream()
                .map(FlashcardState::getLastReviewedAt)
                .filter(Objects::nonNull)
                .max(Comparator.naturalOrder())
                .orElse(null);
        return new FlashcardStatsDto(deck.cards().size(), deck.cards().size() - states.size(), boxes, excluded,
                plan.round(), BoxPolicy.dueBoxes(plan.round()), plan.remaining(), last);
    }
}
