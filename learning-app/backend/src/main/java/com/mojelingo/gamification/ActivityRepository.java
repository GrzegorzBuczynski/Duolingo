package com.mojelingo.gamification;

import java.time.LocalDate;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Tabela activity_days: jeden wiersz na uzytkownika i dzien, liczniki tylko rosna. */
@Repository
public class ActivityRepository {

    private final JdbcTemplate jdbc;

    public ActivityRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void add(Long userId, LocalDate day, int lessons, int cards) {
        jdbc.update("""
                INSERT INTO activity_days (user_id, day, lessons, cards) VALUES (?, ?, ?, ?)
                ON CONFLICT (user_id, day) DO UPDATE
                SET lessons = activity_days.lessons + EXCLUDED.lessons, cards = activity_days.cards + EXCLUDED.cards
                """, userId, day, lessons, cards);
    }

    /** Zaliczone dni rosnaco: ukonczona lekcja albo co najmniej minCards odpowiedzi na kartach. */
    public List<LocalDate> findStudyDays(Long userId, int minCards) {
        return jdbc.query("""
                SELECT day FROM activity_days WHERE user_id = ? AND (lessons > 0 OR cards >= ?) ORDER BY day
                """, (rs, row) -> rs.getObject("day", LocalDate.class), userId, minCards);
    }
}
