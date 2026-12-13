package com.mojelingo.flashcards;

import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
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

    public FlashcardStatsDto deckStats(User user, String courseId, Track track, String deckId, int capacity) {
        DeckDto deck = contentService.findDeck(courseId, deckId);
        int round = progressRepository.findByUserIdAndDeckIdAndTrack(user.getId(), deckId, track)
                .map(DeckProgress::getRound)
                .orElse(1);
        return compute(deck, deckId, stateRepository.findByUserIdAndCourseIdAndTrack(user.getId(), courseId, track),
                round, capacity);
    }

    /** Statystyki wszystkich talii kursu dwoma zapytaniami - dla ekranu Nauka i listy talii. */
    public Map<String, FlashcardStatsDto> courseStats(User user, String courseId, Track track, int capacity) {
        CourseDto course = contentService.findCourse(courseId);
        List<String> deckIds = course.decks().stream().map(DeckSummary::id).toList();
        List<FlashcardState> states = stateRepository.findByUserIdAndCourseIdAndTrack(user.getId(), courseId, track);
        Map<String, Integer> rounds = progressRepository.findByUserIdAndTrackAndDeckIdIn(user.getId(), track, deckIds)
                .stream()
                .collect(Collectors.toMap(DeckProgress::getDeckId, DeckProgress::getRound));
        Map<String, FlashcardStatsDto> result = new LinkedHashMap<>();
        for (String deckId : deckIds) {
            result.put(deckId, compute(contentService.findDeck(courseId, deckId), deckId, states,
                    rounds.getOrDefault(deckId, 1), capacity));
        }
        return result;
    }

    public List<CardDto> excludedCards(User user, String courseId, Track track, String deckId) {
        DeckDto deck = contentService.findDeck(courseId, deckId);
        Set<String> excluded = DeckStates.of(deck,
                stateRepository.findByUserIdAndCourseIdAndTrack(user.getId(), courseId, track))
                .values().stream()
                .filter(FlashcardState::isExcluded)
                .map(FlashcardState::getCardId)
                .collect(Collectors.toSet());
        return deck.cards().stream().filter(c -> excluded.contains(c.id())).toList();
    }

    /**
     * Kontener 1 liczony razem z kartami, ktore wejda do niego na starcie najblizszego przebiegu
     * (kafelek pokazuje pelny kontener, zanim uzytkownik zacznie przebieg).
     */
    private FlashcardStatsDto compute(DeckDto deck, String deckId, List<FlashcardState> courseStates, int round,
            int capacity) {
        Map<String, FlashcardState> states = DeckStates.of(deck, courseStates);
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
        RoundPlanner.Plan plan = RoundPlanner.plan(deck.cards(), DeckStates.snapshot(states), deckId, round,
                BoxPolicy.clampCapacity(capacity));
        boxes.merge(1, plan.refill().size(), Integer::sum);
        Instant last = states.values().stream()
                .map(FlashcardState::getLastReviewedAt)
                .filter(Objects::nonNull)
                .max(Comparator.naturalOrder())
                .orElse(null);
        int fresh = deck.cards().size() - states.size() - plan.refill().size();
        return new FlashcardStatsDto(deck.cards().size(), fresh, boxes, plan.refill().size(), excluded,
                plan.round(), BoxPolicy.dueBoxes(plan.round()), plan.remaining(), last);
    }
}
