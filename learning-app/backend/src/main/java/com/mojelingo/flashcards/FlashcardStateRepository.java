package com.mojelingo.flashcards;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface FlashcardStateRepository extends JpaRepository<FlashcardState, Long> {

    List<FlashcardState> findByUserIdAndCourseIdAndTrack(Long userId, String courseId, Track track);

    Optional<FlashcardState> findByUserIdAndCourseIdAndTrackAndCardId(Long userId, String courseId, Track track,
            String cardId);
}
