package com.mojelingo.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.user.User;

class InviteServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-13T12:00:00Z");
    private InviteCodeRepository repo;
    private AppSettingRepository settings;
    private InviteService service;

    @BeforeEach
    void setUp() {
        repo = mock(InviteCodeRepository.class);
        when(repo.save(any(InviteCode.class))).thenAnswer(inv -> inv.getArgument(0));
        settings = mock(AppSettingRepository.class);
        when(settings.findById(any())).thenReturn(Optional.empty());
        service = new InviteService(repo, settings, Clock.fixed(NOW, ZoneOffset.UTC), false);
    }

    @Test
    void requiredSwitchDefaultsToConfigUntilOwnerSetsIt() {
        assertFalse(service.required());
        service.setRequired(true);
        ArgumentCaptor<AppSetting> saved = ArgumentCaptor.forClass(AppSetting.class);
        verify(settings).save(saved.capture());
        assertEquals("true", saved.getValue().getValue());
        when(settings.findById(InviteService.REQUIRED_KEY)).thenReturn(Optional.of(saved.getValue()));
        assertTrue(service.required());
        service.setRequired(false);
        assertFalse(service.required());
    }

    @Test
    void generatesFormattedUniqueCodesAndStoresOnlyHashes() {
        List<String> codes = service.generate(new User(), 20, 14, "  dla Ani ");
        assertEquals(20, codes.size());
        assertEquals(20, new HashSet<>(codes).size());
        for (String code : codes) {
            assertTrue(code.matches("[" + InviteService.ALPHABET + "]{4}-[" + InviteService.ALPHABET + "]{4}-["
                    + InviteService.ALPHABET + "]{4}"), code);
        }
        ArgumentCaptor<InviteCode> saved = ArgumentCaptor.forClass(InviteCode.class);
        verify(repo, org.mockito.Mockito.times(20)).save(saved.capture());
        InviteCode first = saved.getAllValues().get(0);
        String raw = InviteService.normalize(codes.get(0));
        assertEquals(raw.substring(0, 4), first.getHint());
        assertEquals("dla Ani", first.getNote());
        assertEquals(NOW.plus(Duration.ofDays(14)), first.getExpiresAt());
        assertEquals("active", InviteService.status(first, NOW));
    }

    @Test
    void generateLimits() {
        assertThrows(ResponseStatusException.class, () -> service.generate(new User(), 0, null, null));
        assertThrows(ResponseStatusException.class, () -> service.generate(new User(), 51, null, null));
        assertThrows(ResponseStatusException.class, () -> service.generate(new User(), 1, 0, null));
        assertThrows(ResponseStatusException.class, () -> service.generate(new User(), 1, 366, null));
        assertThrows(ResponseStatusException.class, () -> service.generate(new User(), 1, null, "x".repeat(101)));
        verify(repo, never()).save(any(InviteCode.class));

        // pusta notatka -> brak notatki; bez dni -> bez terminu waznosci
        service.generate(new User(), 1, null, "  ");
        ArgumentCaptor<InviteCode> saved = ArgumentCaptor.forClass(InviteCode.class);
        verify(repo).save(saved.capture());
        assertNull(saved.getValue().getNote());
        assertNull(saved.getValue().getExpiresAt());
    }

    @Test
    void normalizeAcceptsSpacesDashesLowercase() {
        assertEquals("ABCDEFGHJKMN", InviteService.normalize(" abcd-efgh jkmn "));
        assertNull(InviteService.normalize("ABCD-EFGH-JKM"));   // za krotki
        assertNull(InviteService.normalize("ABCD-EFGH-JKM0"));  // 0 spoza alfabetu
        assertNull(InviteService.normalize(null));
        assertEquals("ABCD-EFGH-JKMN", InviteService.format("ABCDEFGHJKMN"));
        assertEquals(InviteService.hash("ABCDEFGHJKMN"), InviteService.hash(InviteService.normalize("abcd efgh jkmn")));
        assertNotEquals(InviteService.hash("ABCDEFGHJKMN"), InviteService.hash("ABCDEFGHJKMP"));
        assertEquals(64, InviteService.hash("ABCDEFGHJKMN").length());
    }

    @Test
    void consumeUsesHashOfNormalizedCode() {
        User user = new User();
        when(repo.consume(eq(InviteService.hash("ABCDEFGHJKMN")), eq(user), eq(NOW))).thenReturn(1);
        assertTrue(service.consume("abcd-efgh-jkmn", user));
        when(repo.consume(anyString(), any(), any())).thenReturn(0);
        assertFalse(service.consume("PQRS-TUVW-XYZ2", user));
    }

    @Test
    void malformedCodeNeverHitsDatabase() {
        assertFalse(service.consume("to-nie-kod", new User()));
        assertFalse(service.consume(null, new User()));
        verify(repo, never()).consume(anyString(), any(), any());
    }

    @Test
    void statusAndRevoke() {
        InviteCode expired = new InviteCode("h1", "ABCD", null, null, NOW.minusSeconds(100), NOW.minusSeconds(1));
        assertEquals("expired", InviteService.status(expired, NOW));
        InviteCode open = new InviteCode("h2", "ABCD", null, null, NOW, null);
        when(repo.findById(7L)).thenReturn(Optional.of(open));
        service.revoke(7L);
        assertEquals("revoked", InviteService.status(open, NOW));
        when(repo.findById(8L)).thenReturn(Optional.empty());
        assertThrows(ResponseStatusException.class, () -> service.revoke(8L));
    }
}
