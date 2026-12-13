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
            @RequestParam(defaultValue = "" + BoxPolicy.DEFAULT_CAPACITY) int capacity) {
        return statsService.courseStats(currentUser.require(), courseId, capacity);
    }

    @GetMapping("/{deckId}/stats")
    public FlashcardStatsDto deckStats(@PathVariable String courseId, @PathVariable String deckId,
            @RequestParam(defaultValue = "" + BoxPolicy.DEFAULT_CAPACITY) int capacity) {
        return statsService.deckStats(currentUser.require(), courseId, deckId, capacity);
    }

    /**
     * Bez box: biezacy przebieg (POST, bo moze rozpoczac nowy i dopelnic K1 nowymi kartami).
     * Z box: wszystkie karty wybranego kontenera od poczatku.
     */
    @PostMapping("/{deckId}/session")
    public FlashcardSessionDto session(@PathVariable String courseId, @PathVariable String deckId,
            @RequestParam(defaultValue = "" + BoxPolicy.DEFAULT_CAPACITY) int capacity,
            @RequestParam(required = false) Integer box) {
        if (box != null) {
            return sessionService.boxSession(currentUser.require(), courseId, deckId, box);
        }
        return sessionService.session(currentUser.require(), courseId, deckId, capacity);
    }

    @GetMapping("/{deckId}/practice")
    public List<FlashcardSessionCardDto> practice(@PathVariable String courseId, @PathVariable String deckId,
            @RequestParam(defaultValue = "10") int limit) {
        return sessionService.practice(currentUser.require(), courseId, deckId, limit);
    }

    @PostMapping("/{deckId}/answer")
    public FlashcardAnswerDto answer(@PathVariable String courseId, @PathVariable String deckId,
            @RequestBody FlashcardAnswerRequest request) {
        return flashcardService.answer(currentUser.require(), courseId, deckId, request.cardId(), request.known());
    }

    @PostMapping("/{deckId}/exclude")
    public FlashcardAnswerDto exclude(@PathVariable String courseId, @PathVariable String deckId,
            @RequestBody FlashcardCardRequest request) {
        return flashcardService.exclude(currentUser.require(), courseId, deckId, request.cardId());
    }

    @PostMapping("/{deckId}/restore")
    public FlashcardAnswerDto restore(@PathVariable String courseId, @PathVariable String deckId,
            @RequestBody FlashcardCardRequest request) {
        return flashcardService.restore(currentUser.require(), courseId, deckId, request.cardId());
    }

    @GetMapping("/{deckId}/excluded")
    public List<CardDto> excluded(@PathVariable String courseId, @PathVariable String deckId) {
        return statsService.excludedCards(currentUser.require(), courseId, deckId);
    }
}
