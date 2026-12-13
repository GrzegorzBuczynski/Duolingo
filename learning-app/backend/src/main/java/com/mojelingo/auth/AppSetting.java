package com.mojelingo.auth;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Ustawienie aplikacji zmieniane przez wlasciciela bez restartu (klucz -> wartosc). */
@Entity
@Table(name = "app_settings")
public class AppSetting {

    @Id
    @Column(length = 64)
    private String key;

    @Column(nullable = false)
    private String value;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected AppSetting() {
    }

    AppSetting(String key, String value, Instant now) {
        this.key = key;
        set(value, now);
    }

    void set(String value, Instant now) {
        this.value = value;
        this.updatedAt = now;
    }

    public String getValue() {
        return value;
    }
}
