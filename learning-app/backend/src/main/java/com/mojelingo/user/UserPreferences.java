package com.mojelingo.user;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Ustawienia i przypiete talie uzytkownika - dokument JSON zapisywany przez frontend (state/preferences.js). */
@Entity
@Table(name = "user_preferences")
public class UserPreferences {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(nullable = false, columnDefinition = "text")
    private String data;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected UserPreferences() {
    }

    public UserPreferences(Long userId, String data) {
        this.userId = userId;
        update(data);
    }

    public void update(String data) {
        this.data = data;
        this.updatedAt = Instant.now();
    }

    public Long getUserId() {
        return userId;
    }

    public String getData() {
        return data;
    }
}
