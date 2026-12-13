package com.mojelingo.flashcards;

import java.time.Clock;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.ContentService;
import com.mojelingo.user.User;

/** Zmiany stanu fiszki: odpowiedz, wyrzucenie z nauki, przywrocenie. */
@Service
public class FlashcardService {

    private final ContentService contentService;
    private final FlashcardStateRepository stateRepository;
    private final DeckProgressRepository progressRepository;
    private final Clock clock;

    public FlashcardService(ContentService contentService, FlashcardStateRepository stateRepository,
            DeckProgressRepository progressRepository, Clock clock) {
        this.contentService = contentService;
        this.stateRepository = stateRepository;
        this.progressRepository = progressRepository;
        this.clock = clock;
    }

    /** Trafienie -> kontener wyzej, pomylka -> K1; karta odhaczona w biezacym przebiegu. */
    @Transactional
    public FlashcardAnswerDto answer(User user, String courseId, String deckId, String cardId, boolean known) {
        FlashcardState state = loadOrCreate(user, courseId, deckId, cardId);
        if (state.isExcluded()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Karta jest wyrzucona z nauki");
        }
        int round = progressRepository.findByUserIdAndDeckId(user.getId(), deckId)
                .map(DeckProgress::getRound)
                .orElse(1);
        state.setBox(BoxPolicy.nextBox(state.getBox(), known));
        state.setLastRound(round);
        state.setLastReviewedAt(clock.instant());
        return FlashcardAnswerDto.of(stateRepository.save(state));
    }

    @Transactional
    public FlashcardAnswerDto exclude(User user, String courseId, String deckId, String cardId) {
        FlashcardState state = loadOrCreate(user, courseId, deckId, cardId);
        state.setExcluded(true);
        return FlashcardAnswerDto.of(stateRepository.save(state));
    }

    /** Wyrzucona karta wraca do K1 i pojawia sie jeszcze w biezacym przebiegu. */
    @Transactional
    public FlashcardAnswerDto restore(User user, String courseId, String deckId, String cardId) {
        validateCard(courseId, deckId, cardId);
        FlashcardState state = stateRepository.findByUserIdAndDeckIdAndCardId(user.getId(), deckId, cardId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Karta nie była wyrzucona"));
        state.setExcluded(false);
        state.setBox(1);
        state.setLastRound(0);
        return FlashcardAnswerDto.of(stateRepository.save(state));
    }

    private FlashcardState loadOrCreate(User user, String courseId, String deckId, String cardId) {
        validateCard(courseId, deckId, cardId);
        return stateRepository.findByUserIdAndDeckIdAndCardId(user.getId(), deckId, cardId)
                .orElseGet(() -> FlashcardState.fresh(user, deckId, cardId));
    }

    private void validateCard(String courseId, String deckId, String cardId) {
        boolean exists = contentService.findDeck(courseId, deckId).cards().stream()
                .anyMatch(c -> c.id().equals(cardId));
        if (!exists) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nieprawidlowa karta");
        }
    }
}
