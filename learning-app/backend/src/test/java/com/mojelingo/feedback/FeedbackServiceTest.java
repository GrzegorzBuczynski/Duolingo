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
        when(repo.limitsOf(USER_ID)).thenReturn(new FeedbackRepository.Limits(0, 0, 0, "normal"));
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
        service.report(user, "audio", null, mapper.readTree("{\"course\":\"fr_es\"}"), "/media/fr/tts/a.m4a");
        verify(repo).addReport(USER_ID, "audio", "", "{\"course\":\"fr_es\"}", "/media/fr/tts/a.m4a");
        service.report(user, "other", "Brak odstępu", null, " ");
        verify(repo).addReport(USER_ID, "other", "Brak odstępu", "{}", null);
    }

    @Test
    void wrongReportsAreRejected() throws Exception {
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.report(user, "note", "x", null, null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.report(user, null, "x", null, null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.report(user, "other", " ", null, null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.report(user, "ui", "x".repeat(101), null, null));
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.report(user, "ui", "", mapper.createArrayNode(), null));
        assertStatus(HttpStatus.PAYLOAD_TOO_LARGE, () -> service.report(user, "ui", "",
                mapper.createObjectNode().put("task", "x".repeat(FeedbackService.MAX_CONTEXT)), null));
        verify(repo, never()).addReport(anyLong(), any(), any(), any(), any());
    }

    private void assertLimit(HttpStatus expected, int ownOpen, int ownDay, int allOpen, String trust) {
        when(repo.limitsOf(USER_ID)).thenReturn(new FeedbackRepository.Limits(ownOpen, ownDay, allOpen, trust));
        assertStatus(expected, () -> service.report(user, "ui", "", null, null));
    }

    @Test
    void reportsAreLimitedPerAccountPerDayAndInTotal() {
        assertLimit(HttpStatus.CONFLICT, FeedbackService.MAX_OPEN_REPORTS, 0, 0, "high");
        assertLimit(HttpStatus.TOO_MANY_REQUESTS, 0, 10, 0, "normal");
        assertLimit(HttpStatus.TOO_MANY_REQUESTS, 0, 2, 0, "low");
        assertLimit(HttpStatus.CONFLICT, 0, 0, FeedbackService.MAX_ALL_OPEN_REPORTS, "normal");
        verify(repo, never()).addReport(anyLong(), any(), any(), any(), any());
        when(repo.limitsOf(USER_ID)).thenReturn(new FeedbackRepository.Limits(29, 29, 999, "high"));
        service.report(user, "ui", "", null, null);
        verify(repo).addReport(USER_ID, "ui", "", "{}", null);
    }

    @Test
    void mineSeparatesNoteFromReports() {
        Instant now = Instant.parse("2026-12-14T10:00:00Z");
        FeedbackDto report = new FeedbackDto(1, "ala", "typo", "", "{}", now, null, null, "normal");
        when(repo.findOpenOf(USER_ID))
                .thenReturn(List.of(report, new FeedbackDto(2, "ala", "note", "Uwagi", "{}", now, null, null, "normal")));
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
        when(repo.close(7, "rejected")).thenReturn(1);
        service.reject(7);
    }
}
