package com.mojelingo.flashcards;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;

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
        Long userId = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Brak użytkownika"))
                .getId();
        Map<Integer, Integer> boxes = BoxPolicy
                .boxByIndex(stateRepository.findByUserIdAndDeckId(userId, deckId));
        return IntStream.range(0, deck.cards().size())
                .mapToObj(i -> new FlashcardSessionCardDto(i, deck.cards().get(i).pl(),
                        deck.cards().get(i).en(), boxes.getOrDefault(i, 1)))
                .filter(c -> c.box() == requested)
                .limit(requested <= BoxPolicy.LEARNING_BOXES ? MAX_PER_SESSION : deck.cards().size())
                .toList();
    }

    @Transactional
    public FlashcardAnswerDto answer(String username, String courseId, String deckId, FlashcardAnswerRequest request) {
        DeckDto deck = deckService.getDeck(courseId, deckId);
        if (request.cardIndex() < 0 || request.cardIndex() >= deck.cards().size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nieprawidlowy indeks karty");
        }
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Brak użytkownika"));
        FlashcardState state = stateRepository
                .findByUserIdAndDeckIdAndCardIndex(user.getId(), deckId, request.cardIndex())
                .orElseGet(() -> {
                    FlashcardState s = new FlashcardState();
                    s.setUser(user);
                    s.setDeckId(deckId);
                    s.setCardIndex(request.cardIndex());
                    s.setBox(1);
                    return s;
                });
        state.setBox(BoxPolicy.promote(state.getBox(), request.known()));
        stateRepository.save(state);
        return new FlashcardAnswerDto(request.cardIndex(), state.getBox());
    }

    /** Przeniesienie fiszki od razu do listy 5 (umiem) - bez powtorek. */
    @Transactional
    public FlashcardAnswerDto master(String username, String courseId, String deckId, int cardIndex) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Brak użytkownika"));
        FlashcardState state = stateRepository
                .findByUserIdAndDeckIdAndCardIndex(user.getId(), deckId, cardIndex)
                .orElseGet(() -> {
                    FlashcardState s = new FlashcardState();
                    s.setUser(user);
                    s.setDeckId(deckId);
                    s.setCardIndex(cardIndex);
                    s.setBox(BoxPolicy.BOXES);
                    return s;
                });
        state.setBox(BoxPolicy.BOXES);
        stateRepository.save(state);
        return new FlashcardAnswerDto(cardIndex, BoxPolicy.BOXES);
    }

    public FlashcardStatsDto stats(String courseId, String deckId, String username) {
        int total = deckService.getDeck(courseId, deckId).cards().size();
        Long userId = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Brak użytkownika"))
                .getId();
        Map<Integer, Integer> boxes = BoxPolicy
                .boxByIndex(stateRepository.findByUserIdAndDeckId(userId, deckId));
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
}
