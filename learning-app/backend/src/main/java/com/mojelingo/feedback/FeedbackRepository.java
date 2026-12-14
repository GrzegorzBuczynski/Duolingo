package com.mojelingo.feedback;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Tabela feedback: uwagi (note) i zgloszenia bledow. */
@Repository
public class FeedbackRepository {

    /** Zgloszenia konta: otwarte i z ostatniej doby; otwarte wszystkich kont; zaufanie konta. */
    public record Limits(int ownOpen, int ownDay, int allOpen, String trust) {
    }

    private static final String SELECT = """
            SELECT f.id, u.username, f.kind, f.text, f.context, f.created_at, f.done_at, f.outcome,
                   coalesce(t.level, 'normal') AS trust
            FROM feedback f JOIN users u ON u.id = f.user_id LEFT JOIN feedback_trust t ON t.user_id = f.user_id
            """;

    private final JdbcTemplate jdbc;

    public FeedbackRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Uwagi konta: zmienia otwarta notatke albo zaklada nowa (poprzednia mogla zostac zalatwiona). */
    public void saveNote(long userId, String text) {
        jdbc.update("""
                INSERT INTO feedback (user_id, kind, text) VALUES (?, 'note', ?)
                ON CONFLICT (user_id) WHERE kind = 'note' AND done_at IS NULL
                DO UPDATE SET text = EXCLUDED.text, created_at = now()
                """, userId, text);
    }

    public void deleteOpenNote(long userId) {
        jdbc.update("DELETE FROM feedback WHERE user_id = ? AND kind = 'note' AND done_at IS NULL", userId);
    }

    /** Otwarte zgloszenie tego samego (target) z tego konta juz jest - nic nie dopisuje. */
    public void addReport(long userId, String kind, String text, String context, String target) {
        jdbc.update("INSERT INTO feedback (user_id, kind, text, context, target) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
                userId, kind, text, context, target);
    }

    /** Blokada konta do konca transakcji - rownolegle zgloszenia nie omina limitow. */
    public void lockAccount(long userId) {
        jdbc.queryForObject("SELECT id FROM users WHERE id = ? FOR UPDATE", Long.class, userId);
    }

    public Limits limitsOf(long userId) {
        return jdbc.queryForObject("""
                SELECT count(*) FILTER (WHERE user_id = ? AND done_at IS NULL) AS own_open,
                       count(*) FILTER (WHERE user_id = ? AND created_at > now() - interval '1 day') AS own_day,
                       count(*) FILTER (WHERE done_at IS NULL) AS all_open,
                       coalesce((SELECT level FROM feedback_trust WHERE user_id = ?), 'normal') AS trust
                FROM feedback WHERE kind <> 'note' AND (user_id = ? OR done_at IS NULL)
                """, (rs, n) -> new Limits(rs.getInt("own_open"), rs.getInt("own_day"), rs.getInt("all_open"),
                rs.getString("trust")), userId, userId, userId, userId);
    }

    public List<FeedbackDto> findOpenOf(long userId) {
        return jdbc.query(SELECT + "WHERE f.user_id = ? AND f.done_at IS NULL ORDER BY f.created_at DESC",
                FeedbackRepository::row, userId);
    }

    /** Wlasne otwarte zgloszenie; 0 - nie ma takiego (albo cudze). */
    public int deleteOpenReport(long userId, long id) {
        return jdbc.update("DELETE FROM feedback WHERE id = ? AND user_id = ? AND kind <> 'note' AND done_at IS NULL",
                id, userId);
    }

    /** Dla wlasciciela: najpierw otwarte, w grupach od najnowszych. */
    public List<FeedbackDto> findAll(int limit) {
        return jdbc.query(SELECT + "ORDER BY (f.done_at IS NOT NULL), f.created_at DESC LIMIT ?",
                FeedbackRepository::row, limit);
    }

    public int close(long id, String outcome) {
        return jdbc.update("UPDATE feedback SET done_at = now(), outcome = ? WHERE id = ? AND done_at IS NULL", outcome, id);
    }

    public int delete(long id) {
        return jdbc.update("DELETE FROM feedback WHERE id = ?", id);
    }

    private static FeedbackDto row(ResultSet rs, int n) throws SQLException {
        Timestamp done = rs.getTimestamp("done_at");
        return new FeedbackDto(rs.getLong("id"), rs.getString("username"), rs.getString("kind"), rs.getString("text"),
                rs.getString("context"), rs.getTimestamp("created_at").toInstant(),
                done == null ? null : done.toInstant(), rs.getString("outcome"), rs.getString("trust"));
    }
}
