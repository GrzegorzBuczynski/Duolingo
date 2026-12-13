package com.mojelingo.flashcards;

import java.time.Instant;

import com.mojelingo.user.User;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Stan jednej fiszki uzytkownika (kontener 1-4, ostatni przebieg, w ktorym ja pokazano).
 * Brak wiersza = karta nowa. Kluczowana po stabilnym ID karty z pliku tresci.
 */
@Entity
@Table(name = "flashcard_state", uniqueConstraints = @UniqueConstraint(columnNames = { "user_id", "deck_id",
        "card_id" }))
public class FlashcardState {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "deck_id", nullable = false)
    private String deckId;

    @Column(name = "card_id", nullable = false)
    private String cardId;

    @Column(nullable = false)
    private int box;

    @Column(name = "last_round", nullable = false)
    private int lastRound;

    @Column(nullable = false)
    private boolean excluded;

    @Column(name = "last_reviewed_at")
    private Instant lastReviewedAt;

    /** Nowa karta w K1, jeszcze nie pokazana w zadnym przebiegu. */
    public static FlashcardState fresh(User user, String deckId, String cardId) {
        FlashcardState s = new FlashcardState();
        s.user = user;
        s.deckId = deckId;
        s.cardId = cardId;
        s.box = 1;
        return s;
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getDeckId() {
        return deckId;
    }

    public String getCardId() {
        return cardId;
    }

    public int getBox() {
        return box;
    }

    public void setBox(int box) {
        this.box = box;
    }

    public int getLastRound() {
        return lastRound;
    }

    public void setLastRound(int lastRound) {
        this.lastRound = lastRound;
    }

    public boolean isExcluded() {
        return excluded;
    }

    public void setExcluded(boolean excluded) {
        this.excluded = excluded;
    }

    public Instant getLastReviewedAt() {
        return lastReviewedAt;
    }

    public void setLastReviewedAt(Instant lastReviewedAt) {
        this.lastReviewedAt = lastReviewedAt;
    }
}
