package com.mojelingo.flashcards;

import java.time.Clock;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.ContentService;
import com.mojelingo.gamification.StreakService;
import com.mojelingo.user.User;

/** Zmiany stanu fiszki (wspolnego dla kursu): odpowiedz, wyrzucenie z nauki, przywrocenie. */
@Service
public class FlashcardService {

    private final ContentService contentService;
    private final FlashcardStateRepository stateRepository;
    private final DeckProgressRepository progressRepository;
    private final StreakService streakService;
    private final Clock clock;

    public FlashcardService(ContentService contentService, FlashcardStateRepository stateRepository,
            DeckProgressRepository progressRepository, StreakService streakService, Clock clock) {
        this.contentService = contentService;
        this.stateRepository = stateRepository;
        this.progressRepository = progressRepository;
        this.streakService = streakService;
        this.clock = clock;
    }

    /** Trafienie -> kontener wyzej, pomylka -> K1; karta odhaczona w biezacym przebiegu tej talii. */
    @Transactional
    public FlashcardAnswerDto answer(User user, String courseId, Track track, String deckId, String cardId,
            boolean known) {
        FlashcardState state = loadOrCreate(user, courseId, track, deckId, cardId);
        if (state.isExcluded()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Karta jest wyrzucona z nauki");
        }
        int round = progressRepository.findByUserIdAndDeckIdAndTrack(user.getId(), deckId, track)
                .map(DeckProgress::getRound)
                .orElse(1);
        state.setBox(BoxPolicy.nextBox(state.getBox(), known));
        state.setDeckId(deckId);
        state.setLastRound(round);
        state.setLastReviewedAt(clock.instant());
        streakService.recordCard(user);
        return FlashcardAnswerDto.of(stateRepository.save(state));
    }

    @Transactional
    public FlashcardAnswerDto exclude(User user, String courseId, Track track, String deckId, String cardId) {
        FlashcardState state = loadOrCreate(user, courseId, track, deckId, cardId);
        state.setExcluded(true);
        return FlashcardAnswerDto.of(stateRepository.save(state));
    }

    /** Wyrzucona karta wraca do K1 i pojawia sie jeszcze w biezacym przebiegu. */
    @Transactional
    public FlashcardAnswerDto restore(User user, String courseId, Track track, String deckId, String cardId) {
        validateCard(courseId, deckId, cardId);
        FlashcardState state = stateRepository
                .findByUserIdAndCourseIdAndTrackAndCardId(user.getId(), courseId, track, cardId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Karta nie była wyrzucona"));
        state.setExcluded(false);
        state.setBox(1);
        state.setLastRound(0);
        return FlashcardAnswerDto.of(stateRepository.save(state));
    }

    private FlashcardState loadOrCreate(User user, String courseId, Track track, String deckId, String cardId) {
        validateCard(courseId, deckId, cardId);
        return stateRepository.findByUserIdAndCourseIdAndTrackAndCardId(user.getId(), courseId, track, cardId)
                .orElseGet(() -> FlashcardState.fresh(user, courseId, track, deckId, cardId));
    }

    private void validateCard(String courseId, String deckId, String cardId) {
        boolean exists = contentService.findDeck(courseId, deckId).cards().stream()
                .anyMatch(c -> c.id().equals(cardId));
        if (!exists) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nieprawidlowa karta");
        }
    }
}
