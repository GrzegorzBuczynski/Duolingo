package com.mojelingo.flashcards;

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
 * Stan jednej fiszki uzytkownika (system Leitnera, box 1-5).
 * Kluczowana po stabilnym ID karty z pliku tresci - pozycja w talii nie ma znaczenia.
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

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getDeckId() {
        return deckId;
    }

    public void setDeckId(String deckId) {
        this.deckId = deckId;
    }

    public String getCardId() {
        return cardId;
    }

    public void setCardId(String cardId) {
        this.cardId = cardId;
    }

    public int getBox() {
        return box;
    }

    public void setBox(int box) {
        this.box = box;
    }
}
