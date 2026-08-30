package com.mojelingo.flashcards;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mojelingo.user.DemoUserInitializer;

@RestController
@RequestMapping("/api/flashcards/{courseId}/{deckId}")
public class FlashcardController {

    private final FlashcardService flashcardService;

    public FlashcardController(FlashcardService flashcardService) {
        this.flashcardService = flashcardService;
    }

    @GetMapping("/session")
    public List<FlashcardSessionCardDto> session(@PathVariable String courseId, @PathVariable String deckId,
            @RequestParam(required = false) Integer box) {
        return flashcardService.buildSession(courseId, deckId, DemoUserInitializer.DEMO_USERNAME, box);
    }

    @PostMapping("/answer")
    public FlashcardAnswerDto answer(@PathVariable String courseId, @PathVariable String deckId,
            @RequestBody FlashcardAnswerRequest request) {
        return flashcardService.answer(DemoUserInitializer.DEMO_USERNAME, courseId, deckId, request);
    }

    @PostMapping("/master")
    public FlashcardAnswerDto master(@PathVariable String courseId, @PathVariable String deckId,
            @RequestBody FlashcardMasterRequest request) {
        return flashcardService.master(DemoUserInitializer.DEMO_USERNAME, courseId, deckId, request.cardIndex());
    }

    @GetMapping("/stats")
    public FlashcardStatsDto stats(@PathVariable String courseId, @PathVariable String deckId) {
        return flashcardService.stats(courseId, deckId, DemoUserInitializer.DEMO_USERNAME);
    }
}
