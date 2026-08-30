package com.mojelingo.flashcards;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface FlashcardStateRepository extends JpaRepository<FlashcardState, Long> {

    List<FlashcardState> findByUserIdAndDeckId(Long userId, String deckId);

    Optional<FlashcardState> findByUserIdAndDeckIdAndCardIndex(Long userId, String deckId, int cardIndex);
}
