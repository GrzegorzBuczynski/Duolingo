package com.mojelingo.flashcards;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.ContentService;
import com.mojelingo.content.dto.CardDto;
import com.mojelingo.content.dto.DeckDto;
import com.mojelingo.user.User;

/**
 * Przebiegi (rozpoczecie/kontynuacja, dopelnienie K1) i nauka wybranego kontenera - osobno dla kazdej
 * sciezki postepu: fiszki i pary (CARDS) albo wpisywanie (TYPE).
 */
@Service
public class FlashcardSessionService {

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
     * minCards > 0: gdy w przebiegu zostalo mniej kart, dolaczany jest nastepny przebieg (Pary potrzebuja zestawu).
     * Blokada wiersza przebiegu: dwa rownolegle wywolania (np. podwojne klikniecie) nie dopelniaja K1 dwa razy.
     */
    @Transactional
    public FlashcardSessionDto session(User user, String courseId, Track track, String deckId, int capacity,
            int minCards) {
        DeckDto deck = contentService.findDeck(courseId, deckId);
        DeckProgress progress = lockProgress(user, track, deckId);
        Map<String, FlashcardState> states = deckStates(user, courseId, track, deck);

        RoundPlanner.Plan plan = RoundPlanner.planAhead(deck.cards(), DeckStates.snapshot(states), deckId,
                progress.getRound(), BoxPolicy.clampCapacity(capacity), Math.max(0, minCards));
        startRound(user, courseId, track, deckId, progress, plan, states);

        List<FlashcardSessionCardDto> cards = plan.cards().stream()
                .map(c -> toDto(c, states.get(c.id()).getBox()))
                .toList();
        return new FlashcardSessionDto(plan.round(), BoxPolicy.dueBoxes(plan.round()), cards);
    }

    /**
     * Wszystkie karty jednego kontenera od poczatku (kolejnosc talii) - nauka wybranego kontenera recznie.
     * Kontener 1 przed nierozpoczetym przebiegiem jest najpierw dopelniany nowymi (jak na starcie przebiegu),
     * zeby pokazywal tyle kart, ile kafelek.
     */
    @Transactional
    public FlashcardSessionDto boxSession(User user, String courseId, Track track, String deckId, int box,
            int capacity) {
        if (box < 1 || box > BoxPolicy.BOXES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nieprawidlowy numer kontenera");
        }
        DeckDto deck = contentService.findDeck(courseId, deckId);
        DeckProgress progress = lockProgress(user, track, deckId);
        Map<String, FlashcardState> states = deckStates(user, courseId, track, deck);
        if (box == 1) {
            RoundPlanner.Plan plan = RoundPlanner.plan(deck.cards(), DeckStates.snapshot(states), deckId,
                    progress.getRound(), BoxPolicy.clampCapacity(capacity));
            if (!plan.refill().isEmpty()) {
                startRound(user, courseId, track, deckId, progress, plan, states);
            }
        }
        List<FlashcardSessionCardDto> cards = deck.cards().stream()
                .filter(c -> {
                    FlashcardState s = states.get(c.id());
                    return s != null && !s.isExcluded() && s.getBox() == box;
                })
                .map(c -> toDto(c, box))
                .toList();
        return new FlashcardSessionDto(progress.getRound(), List.of(box), cards);
    }

    private DeckProgress lockProgress(User user, Track track, String deckId) {
        progressRepository.ensureExists(user.getId(), deckId, track.name());
        return progressRepository.lock(user.getId(), deckId, track);
    }

    /** Zapis dopelnienia K1 (nowe stany w states) i numeru przebiegu. */
    private void startRound(User user, String courseId, Track track, String deckId, DeckProgress progress,
            RoundPlanner.Plan plan, Map<String, FlashcardState> states) {
        for (CardDto card : plan.refill()) {
            states.put(card.id(),
                    stateRepository.save(FlashcardState.fresh(user, courseId, track, deckId, card.id())));
        }
        progress.setRound(plan.round());
        progressRepository.save(progress);
    }

    private Map<String, FlashcardState> deckStates(User user, String courseId, Track track, DeckDto deck) {
        return new HashMap<>(DeckStates.of(deck,
                stateRepository.findByUserIdAndCourseIdAndTrack(user.getId(), courseId, track)));
    }

    private static FlashcardSessionCardDto toDto(CardDto card, int box) {
        return new FlashcardSessionCardDto(card.id(), card.front(), card.back(), box, card.audioFront(),
                card.audioBack());
    }
}
