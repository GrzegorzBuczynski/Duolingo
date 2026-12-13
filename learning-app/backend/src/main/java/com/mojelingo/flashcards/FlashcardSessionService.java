package com.mojelingo.flashcards;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.ContentService;
import com.mojelingo.content.dto.CardDto;
import com.mojelingo.content.dto.DeckDto;
import com.mojelingo.user.User;

/**
 * Przebiegi fiszek (rozpoczecie/kontynuacja, dopelnienie K1) oraz losowa porcja do cwiczen
 * (Pary, Wpisywanie) - cwiczenia nie zmieniaja kontenerow.
 */
@Service
public class FlashcardSessionService {

    static final int MAX_PRACTICE = 50;

    private final ContentService contentService;
    private final FlashcardStateRepository stateRepository;
    private final DeckProgressRepository progressRepository;

    public FlashcardSessionService(ContentService contentService, FlashcardStateRepository stateRepository,
            DeckProgressRepository progressRepository) {
        this.contentService = contentService;
        this.stateRepository = stateRepository;
        this.progressRepository = progressRepository;
    }

    /**
     * Pozostale karty biezacego przebiegu; ukonczony przebieg przechodzi w nastepny (z dopelnieniem K1).
     * Blokada wiersza przebiegu: dwa rownolegle wywolania (np. podwojne klikniecie) nie dopelniaja K1 dwa razy.
     */
    @Transactional
    public FlashcardSessionDto session(User user, String courseId, String deckId, int capacity) {
        DeckDto deck = contentService.findDeck(courseId, deckId);
        progressRepository.ensureExists(user.getId(), deckId);
        DeckProgress progress = progressRepository.lock(user.getId(), deckId);
        Map<String, FlashcardState> states = new HashMap<>(byCardId(user, deckId));

        RoundPlanner.Plan plan = RoundPlanner.plan(deck.cards(), states, progress.getRound(),
                BoxPolicy.clampCapacity(capacity));
        for (CardDto card : plan.refill()) {
            states.put(card.id(), stateRepository.save(FlashcardState.fresh(user, deckId, card.id())));
        }
        progress.setRound(plan.round());
        progressRepository.save(progress);

        List<FlashcardSessionCardDto> cards = RoundPlanner.queue(deck.cards(), states, plan.round()).stream()
                .map(c -> toDto(c, states.get(c.id()).getBox()))
                .toList();
        return new FlashcardSessionDto(plan.round(), BoxPolicy.dueBoxes(plan.round()), cards);
    }

    /** Karty w nauce w losowej kolejnosci, dopelnione nowymi; bez wyrzuconych. */
    public List<FlashcardSessionCardDto> practice(User user, String courseId, String deckId, int limit) {
        DeckDto deck = contentService.findDeck(courseId, deckId);
        Map<String, FlashcardState> states = byCardId(user, deckId);
        List<CardDto> learning = new ArrayList<>(deck.cards().stream()
                .filter(c -> states.containsKey(c.id()) && !states.get(c.id()).isExcluded())
                .toList());
        Collections.shuffle(learning);
        Stream<CardDto> fresh = deck.cards().stream().filter(c -> !states.containsKey(c.id()));
        List<FlashcardSessionCardDto> picked = new ArrayList<>(Stream.concat(learning.stream(), fresh)
                .limit(Math.max(1, Math.min(limit, MAX_PRACTICE)))
                .map(c -> toDto(c, states.containsKey(c.id()) ? states.get(c.id()).getBox() : 0))
                .toList());
        Collections.shuffle(picked);
        return picked;
    }

    private Map<String, FlashcardState> byCardId(User user, String deckId) {
        return stateRepository.findByUserIdAndDeckId(user.getId(), deckId).stream()
                .collect(Collectors.toMap(FlashcardState::getCardId, Function.identity()));
    }

    /** Wszystkie karty jednego kontenera od poczatku (kolejnosc talii) - nauka wybranego kontenera recznie. */
    public FlashcardSessionDto boxSession(User user, String courseId, String deckId, int box) {
        if (box < 1 || box > BoxPolicy.BOXES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nieprawidlowy numer kontenera");
        }
        DeckDto deck = contentService.findDeck(courseId, deckId);
        Map<String, FlashcardState> states = byCardId(user, deckId);
        int round = progressRepository.findByUserIdAndDeckId(user.getId(), deckId).map(DeckProgress::getRound)
                .orElse(1);
        List<FlashcardSessionCardDto> cards = deck.cards().stream()
                .filter(c -> {
                    FlashcardState s = states.get(c.id());
                    return s != null && !s.isExcluded() && s.getBox() == box;
                })
                .map(c -> toDto(c, box))
                .toList();
        return new FlashcardSessionDto(round, List.of(box), cards);
    }

    private static FlashcardSessionCardDto toDto(CardDto card, int box) {
        return new FlashcardSessionCardDto(card.id(), card.front(), card.back(), box, card.audioFront(),
                card.audioBack());
    }
}
