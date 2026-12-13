package com.mojelingo.flashcards;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface FlashcardStateRepository extends JpaRepository<FlashcardState, Long> {

    List<FlashcardState> findByUserIdAndCourseIdAndTrack(Long userId, String courseId, Track track);

    Optional<FlashcardState> findByUserIdAndCourseIdAndTrackAndCardId(Long userId, String courseId, Track track,
            String cardId);

    void deleteByUserIdAndCourseId(Long userId, String courseId);

    @Query("select distinct s.courseId from FlashcardState s where s.user.id = :userId")
    List<String> findCourseIdsByUserId(Long userId);
}
