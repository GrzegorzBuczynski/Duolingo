package com.mojelingo.flashcards;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mojelingo.content.dto.CardDto;
import com.mojelingo.user.CurrentUser;

/** track - sciezka postepu: cards (fiszki i pary, domyslnie) albo type (wpisywanie, wlasne kontenery). */
@RestController
@RequestMapping("/api/flashcards/{courseId}")
public class FlashcardController {

    private final FlashcardService flashcardService;
    private final FlashcardSessionService sessionService;
    private final FlashcardStatsService statsService;
    private final CurrentUser currentUser;

    public FlashcardController(FlashcardService flashcardService, FlashcardSessionService sessionService,
            FlashcardStatsService statsService, CurrentUser currentUser) {
        this.flashcardService = flashcardService;
        this.sessionService = sessionService;
        this.statsService = statsService;
        this.currentUser = currentUser;
    }

    @GetMapping("/stats")
    public Map<String, FlashcardStatsDto> courseStats(@PathVariable String courseId,
            @RequestParam(defaultValue = "" + BoxPolicy.DEFAULT_CAPACITY) int capacity, @RequestParam(defaultValue = "cards") String track) {
        return statsService.courseStats(currentUser.require(), courseId, Track.of(track), capacity);
    }

    @GetMapping("/{deckId}/stats")
    public FlashcardStatsDto deckStats(@PathVariable String courseId, @PathVariable String deckId,
            @RequestParam(defaultValue = "" + BoxPolicy.DEFAULT_CAPACITY) int capacity, @RequestParam(defaultValue = "cards") String track) {
        return statsService.deckStats(currentUser.require(), courseId, Track.of(track), deckId, capacity);
    }

    /**
     * Bez box: biezacy przebieg (POST, bo moze rozpoczac nowy i dopelnic K1 nowymi kartami);
     * min - gdy w przebiegu zostalo mniej kart, dolaczany jest nastepny (Pary).
     * Z box: wszystkie karty wybranego kontenera od poczatku.
     */
    @PostMapping("/{deckId}/session")
    public FlashcardSessionDto session(@PathVariable String courseId, @PathVariable String deckId,
            @RequestParam(defaultValue = "" + BoxPolicy.DEFAULT_CAPACITY) int capacity,
            @RequestParam(required = false) Integer box,
            @RequestParam(defaultValue = "0") int min, @RequestParam(defaultValue = "cards") String track) {
        if (box != null) {
            return sessionService.boxSession(currentUser.require(), courseId, Track.of(track), deckId, box, capacity);
        }
        return sessionService.session(currentUser.require(), courseId, Track.of(track), deckId, capacity, min);
    }

    @PostMapping("/{deckId}/answer")
    public FlashcardAnswerDto answer(@PathVariable String courseId, @PathVariable String deckId,
            @RequestBody FlashcardAnswerRequest request, @RequestParam(defaultValue = "cards") String track) {
        return flashcardService.answer(currentUser.require(), courseId, Track.of(track), deckId, request.cardId(),
                request.known());
    }

    @PostMapping("/{deckId}/exclude")
    public FlashcardAnswerDto exclude(@PathVariable String courseId, @PathVariable String deckId,
            @RequestBody FlashcardCardRequest request, @RequestParam(defaultValue = "cards") String track) {
        return flashcardService.exclude(currentUser.require(), courseId, Track.of(track), deckId, request.cardId());
    }

    @PostMapping("/{deckId}/restore")
    public FlashcardAnswerDto restore(@PathVariable String courseId, @PathVariable String deckId,
            @RequestBody FlashcardCardRequest request, @RequestParam(defaultValue = "cards") String track) {
        return flashcardService.restore(currentUser.require(), courseId, Track.of(track), deckId, request.cardId());
    }

    @GetMapping("/{deckId}/excluded")
    public List<CardDto> excluded(@PathVariable String courseId, @PathVariable String deckId, @RequestParam(defaultValue = "cards") String track) {
        return statsService.excludedCards(currentUser.require(), courseId, Track.of(track), deckId);
    }
}
