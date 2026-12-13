package com.mojelingo.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface UserPreferencesRepository extends JpaRepository<UserPreferences, Long> {

    /** Jednym poleceniem - dwa rownoczesne pierwsze zapisy (dwie karty przegladarki) nie koncza sie bledem. */
    @Modifying
    @Query(value = """
            INSERT INTO user_preferences (user_id, data, updated_at) VALUES (:userId, :data, now())
            ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at
            """, nativeQuery = true)
    void upsert(Long userId, String data);
}
