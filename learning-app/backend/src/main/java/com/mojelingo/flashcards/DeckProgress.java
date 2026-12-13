package com.mojelingo.flashcards;

import com.mojelingo.user.User;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/** Numer biezacego przebiegu uzytkownika w talii (od 1), osobno dla kazdej sciezki postepu. */
@Entity
@Table(name = "deck_progress", uniqueConstraints = @UniqueConstraint(columnNames = { "user_id", "deck_id",
        "track" }))
public class DeckProgress {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "deck_id", nullable = false)
    private String deckId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Track track;

    @Column(name = "round_no", nullable = false)
    private int round;

    public User getUser() {
        return user;
    }

    public String getDeckId() {
        return deckId;
    }

    public int getRound() {
        return round;
    }

    public void setRound(int round) {
        this.round = round;
    }
}
