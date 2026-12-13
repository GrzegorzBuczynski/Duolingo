package com.mojelingo.feedback;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mojelingo.user.User;

class FeedbackServiceTest {

    private static final long USER_ID = 7;
    private final ObjectMapper mapper = new ObjectMapper();
    private FeedbackRepository repo;
    private FeedbackService service;
    private User user;

    @BeforeEach
    void setUp() {
        repo = mock(FeedbackRepository.class);
        service = new FeedbackService(repo);
        user = mock(User.class);
        when(user.getId()).thenReturn(USER_ID);
    }

    private void assertStatus(HttpStatus status, Runnable action) {
        assertEquals(status, assertThrows(ResponseStatusException.class, action::run).getStatusCode());
    }

    @Test
    void noteIsTrimmedLimitedAndEmptyTextRemovesIt() {
        service.saveNote(user, "  Więcej opowieści!  ");
        verify(repo).saveNote(USER_ID, "Więcej opowieści!");
        service.saveNote(user, "a".repeat(FeedbackService.MAX_NOTE));
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.saveNote(user, "a".repeat(FeedbackService.MAX_NOTE + 1)));
        service.saveNote(user, "   ");
        verify(repo).deleteOpenNote(USER_ID);
    }

    @Test
    void reportStoresKindTextAndPlace() throws Exception {
        service.report(user, "audio", null, mapper.readTree("{\"course\":\"fr_es\"}"));
        verify(repo).addReport(USER_ID, "audio", "", "{\"course\":\"fr_es\"}");
        service.report(user, "other", "Brak odstępu", null);
        verify(repo).addReport(USER_ID, "other", "Brak odstępu", "{}");
    }

    @Test
    void wrongReportsAreRejected() throws Exception {
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.report(user, "note", "x", null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.report(user, null, "x", null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.report(user, "other", " ", null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.report(user, "ui", "x".repeat(101), null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.report(user, "ui", "", mapper.createArrayNode()));
        assertStatus(HttpStatus.PAYLOAD_TOO_LARGE, () -> service.report(user, "ui", "",
                mapper.createObjectNode().put("task", "x".repeat(FeedbackService.MAX_CONTEXT))));
        when(repo.countOpenReports(USER_ID)).thenReturn(FeedbackService.MAX_OPEN_REPORTS);
        assertStatus(HttpStatus.CONFLICT, () -> service.report(user, "ui", "", null));
        verify(repo, never()).addReport(anyLong(), any(), any(), any());
    }

    @Test
    void mineSeparatesNoteFromReports() {
        Instant now = Instant.parse("2026-12-14T10:00:00Z");
        FeedbackDto report = new FeedbackDto(1, "ala", "typo", "", "{}", now, null);
        when(repo.findOpenOf(USER_ID))
                .thenReturn(List.of(report, new FeedbackDto(2, "ala", "note", "Uwagi", "{}", now, null)));
        FeedbackService.MyFeedback mine = service.mine(user);
        assertEquals("Uwagi", mine.note());
        assertEquals(List.of(report), mine.reports());
    }

    @Test
    void onlyOwnOpenReportCanBeWithdrawn() {
        when(repo.deleteOpenReport(USER_ID, 5)).thenReturn(1);
        service.withdraw(user, 5);
        assertStatus(HttpStatus.NOT_FOUND, () -> service.withdraw(user, 6));
        assertStatus(HttpStatus.NOT_FOUND, () -> service.markDone(6));
    }
}
