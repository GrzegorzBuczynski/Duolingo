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

    private static final String SELECT = """
            SELECT f.id, u.username, f.kind, f.text, f.context, f.created_at, f.done_at
            FROM feedback f JOIN users u ON u.id = f.user_id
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

    public void addReport(long userId, String kind, String text, String context) {
        jdbc.update("INSERT INTO feedback (user_id, kind, text, context) VALUES (?, ?, ?, ?)",
                userId, kind, text, context);
    }

    public int countOpenReports(long userId) {
        Integer count = jdbc.queryForObject(
                "SELECT count(*) FROM feedback WHERE user_id = ? AND kind <> 'note' AND done_at IS NULL",
                Integer.class, userId);
        return count == null ? 0 : count;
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

    public int markDone(long id) {
        return jdbc.update("UPDATE feedback SET done_at = now() WHERE id = ? AND done_at IS NULL", id);
    }

    public int delete(long id) {
        return jdbc.update("DELETE FROM feedback WHERE id = ?", id);
    }

    private static FeedbackDto row(ResultSet rs, int n) throws SQLException {
        Timestamp done = rs.getTimestamp("done_at");
        return new FeedbackDto(rs.getLong("id"), rs.getString("username"), rs.getString("kind"), rs.getString("text"),
                rs.getString("context"), rs.getTimestamp("created_at").toInstant(),
                done == null ? null : done.toInstant());
    }
}
