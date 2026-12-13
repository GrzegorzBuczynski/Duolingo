package com.mojelingo.flashcards;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface DeckProgressRepository extends JpaRepository<DeckProgress, Long> {

    Optional<DeckProgress> findByUserIdAndDeckIdAndTrack(Long userId, String deckId, Track track);

    List<DeckProgress> findByUserIdAndTrackAndDeckIdIn(Long userId, Track track, Collection<String> deckIds);

    void deleteByUserIdAndDeckIdIn(Long userId, Collection<String> deckIds);

    /** Tworzy wiersz przebiegu, jesli go nie ma - bez wyjatku przy rownoleglym wywolaniu. */
    @Modifying
    @Query(value = "INSERT INTO deck_progress (user_id, deck_id, track, round_no) VALUES (:userId, :deckId, :track, 1) "
            + "ON CONFLICT (user_id, deck_id, track) DO NOTHING", nativeQuery = true)
    void ensureExists(@Param("userId") Long userId, @Param("deckId") String deckId, @Param("track") String track);

    /** SELECT ... FOR UPDATE - rownolegle sesje tej samej talii wykonuja sie po kolei. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM DeckProgress p WHERE p.user.id = :userId AND p.deckId = :deckId AND p.track = :track")
    DeckProgress lock(@Param("userId") Long userId, @Param("deckId") String deckId, @Param("track") Track track);
}
