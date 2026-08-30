package com.mojelingo.flashcards;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.content.DeckService;
import com.mojelingo.content.dto.DeckDto;
import com.mojelingo.user.User;
import com.mojelingo.user.UserRepository;

@Service
public class FlashcardService {

    private static final int MAX_PER_SESSION = 50;

    private final DeckService deckService;
    private final FlashcardStateRepository stateRepository;
    private final UserRepository userRepository;

    public FlashcardService(DeckService deckService, FlashcardStateRepository stateRepository,
            UserRepository userRepository) {
        this.deckService = deckService;
        this.stateRepository = stateRepository;
        this.userRepository = userRepository;
    }

    /** Karty z wybranej listy; listy 1-4 ograniczone do 50, lista 5 (umiem) bez limitu. */
    public List<FlashcardSessionCardDto> buildSession(String courseId, String deckId, String username, Integer box) {
        int requested = box == null ? 1 : box;
        if (requested < 1 || requested > BoxPolicy.BOXES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nieprawidlowy numer listy");
        }
        DeckDto deck = deckService.getDeck(courseId, deckId);
        Long userId = findUserId(username);
        Map<String, Integer> boxes = BoxPolicy
                .boxById(stateRepository.findByUserIdAndDeckId(userId, deckId));
        return deck.cards().stream()
                .filter(c -> boxes.getOrDefault(c.id(), 1) == requested)
                .limit(requested <= BoxPolicy.LEARNING_BOXES ? MAX_PER_SESSION : deck.cards().size())
                .map(c -> new FlashcardSessionCardDto(c.id(), c.front(), c.back(),
                        boxes.getOrDefault(c.id(), 1)))
                .toList();
    }

    @Transactional
    public FlashcardAnswerDto answer(String username, String courseId, String deckId, FlashcardAnswerRequest request) {
        validateCard(courseId, deckId, request.cardId());
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Brak użytkownika"));
        FlashcardState state = stateRepository
                .findByUserIdAndDeckIdAndCardId(user.getId(), deckId, request.cardId())
                .orElseGet(() -> {
                    FlashcardState s = new FlashcardState();
                    s.setUser(user);
                    s.setDeckId(deckId);
                    s.setCardId(request.cardId());
                    s.setBox(1);
                    return s;
                });
        state.setBox(BoxPolicy.promote(state.getBox(), request.known()));
        stateRepository.save(state);
        return new FlashcardAnswerDto(request.cardId(), state.getBox());
    }

    /** Przeniesienie fiszki od razu do listy 5 (umiem) - bez powtorek. */
    @Transactional
    public FlashcardAnswerDto master(String username, String courseId, String deckId, String cardId) {
        validateCard(courseId, deckId, cardId);
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Brak użytkownika"));
        FlashcardState state = stateRepository
                .findByUserIdAndDeckIdAndCardId(user.getId(), deckId, cardId)
                .orElseGet(() -> {
                    FlashcardState s = new FlashcardState();
                    s.setUser(user);
                    s.setDeckId(deckId);
                    s.setCardId(cardId);
                    s.setBox(BoxPolicy.BOXES);
                    return s;
                });
        state.setBox(BoxPolicy.BOXES);
        stateRepository.save(state);
        return new FlashcardAnswerDto(cardId, BoxPolicy.BOXES);
    }

    public FlashcardStatsDto stats(String courseId, String deckId, String username) {
        int total = deckService.getDeck(courseId, deckId).cards().size();
        Long userId = findUserId(username);
        Map<String, Integer> boxes = BoxPolicy
                .boxById(stateRepository.findByUserIdAndDeckId(userId, deckId));
        Map<Integer, Long> distribution = new HashMap<>();
        int higher = 0;
        for (int box = 2; box <= BoxPolicy.BOXES; box++) {
            final int currentBox = box;
            long count = boxes.values().stream().filter(b -> b == currentBox).count();
            distribution.put(box, count);
            higher += count;
        }
        distribution.put(1, (long) total - higher);
        return new FlashcardStatsDto(total, distribution);
    }

    private void validateCard(String courseId, String deckId, String cardId) {
        DeckDto deck = deckService.getDeck(courseId, deckId);
        boolean exists = deck.cards().stream().anyMatch(c -> c.id().equals(cardId));
        if (!exists) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nieprawidlowa karta");
        }
    }

    private Long findUserId(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Brak użytkownika"))
                .getId();
    }
}
