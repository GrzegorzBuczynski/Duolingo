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

    Optional<DeckProgress> findByUserIdAndDeckId(Long userId, String deckId);

    List<DeckProgress> findByUserIdAndDeckIdIn(Long userId, Collection<String> deckIds);

    /** Tworzy wiersz przebiegu, jesli go nie ma - bez wyjatku przy rownoleglym wywolaniu. */
    @Modifying
    @Query(value = "INSERT INTO deck_progress (user_id, deck_id, round_no) VALUES (:userId, :deckId, 1) "
            + "ON CONFLICT (user_id, deck_id) DO NOTHING", nativeQuery = true)
    void ensureExists(@Param("userId") Long userId, @Param("deckId") String deckId);

    /** SELECT ... FOR UPDATE - rownolegle sesje tej samej talii wykonuja sie po kolei. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM DeckProgress p WHERE p.user.id = :userId AND p.deckId = :deckId")
    DeckProgress lock(@Param("userId") Long userId, @Param("deckId") String deckId);
}
