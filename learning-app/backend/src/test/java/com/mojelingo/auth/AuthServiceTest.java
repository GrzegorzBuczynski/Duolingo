package com.mojelingo.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.user.Role;
import com.mojelingo.user.User;
import com.mojelingo.user.UserRepository;

class AuthServiceTest {

    private final PasswordEncoder encoder = PasswordEncoderFactories.createDelegatingPasswordEncoder();
    private UserRepository repo;
    private InviteService invites;
    private User demo;

    @BeforeEach
    void setUp() {
        repo = mock(UserRepository.class);
        invites = mock(InviteService.class);
        demo = new User();
        demo.setUsername("demo");
        demo.setRole(Role.OWNER);
        when(repo.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(repo.findByUsername(any())).thenReturn(Optional.empty());
        when(repo.count()).thenReturn(1L);
    }

    /** Wymog kodow wylaczony (przelacznik wlasciciela); z wymogiem - withInvites(). */
    private AuthService service(boolean open, boolean claim) {
        when(invites.required()).thenReturn(false);
        return new AuthService(repo, encoder, invites, open, claim);
    }

    private AuthService withInvites() {
        when(invites.required()).thenReturn(true);
        return new AuthService(repo, encoder, invites, true, true);
    }

    private static HttpStatus status(Runnable r) {
        return HttpStatus.valueOf(assertThrows(ResponseStatusException.class, r::run).getStatusCode().value());
    }

    @Test
    void firstRegistrationTakesOverDemo() {
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        AuthService auth = service(true, true);
        assertTrue(auth.demoClaimable());

        User owner = auth.register("grzegorz", "tajne-haslo", true, null);
        assertSame(demo, owner);
        assertEquals("grzegorz", owner.getUsername());
        assertEquals(Role.OWNER, owner.getRole());
        assertTrue(encoder.matches("tajne-haslo", owner.getPasswordHash()));
    }

    @Test
    void demoWithPasswordCannotBeClaimed() {
        demo.setPasswordHash(encoder.encode("cokolwiek-1"));
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        AuthService auth = service(true, true);
        assertFalse(auth.demoClaimable());

        User user = auth.register("ktos", "haslo-ktosia", true, null);
        assertNotEquals(demo, user);
        assertEquals(Role.USER, user.getRole());
    }

    @Test
    void withoutClaimNewUserAccount() {
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        User user = service(true, true).register("anna", "haslo-anny-1", false, null);
        assertNotEquals(demo, user);
        assertEquals(Role.USER, user.getRole());
        assertEquals("demo", demo.getUsername());
    }

    @Test
    void claimDisabledInConfig() {
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        AuthService auth = service(true, false);
        assertFalse(auth.demoClaimable());
        assertEquals(Role.USER, auth.register("anna", "haslo-anny-1", true, null).getRole());
    }

    @Test
    void closedRegistrationStillAllowsDemoClaim() {
        assertEquals(HttpStatus.FORBIDDEN, status(() -> service(false, true).register("anna", "haslo-anny-1", false, null)));
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        assertEquals(Role.OWNER, service(false, true).register("grzegorz", "tajne-haslo", true, null).getRole());
    }

    @Test
    void takenUsernameIsConflict() {
        User other = new User();
        other.setUsername("anna");
        when(repo.findByUsername("anna")).thenReturn(Optional.of(other));
        assertEquals(HttpStatus.CONFLICT, status(() -> service(true, true).register("anna", "haslo-anny-1", false, null)));
    }

    @Test
    void claimingDemoMayKeepNameDemo() {
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        assertSame(demo, service(true, true).register("demo", "nowe-haslo-1", true, null));
    }

    @Test
    void firstAccountOnFreshInstallIsOwner() {
        when(repo.count()).thenReturn(0L);
        assertEquals(Role.OWNER, service(true, true).register("admin", "haslo-admina", false, null).getRole());
    }

    @Test
    void inviteRequiredForNewAccount() {
        AuthService auth = withInvites();
        assertTrue(auth.inviteRequired());
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.register("anna", "haslo-anny-1", false, null)));
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.register("anna", "haslo-anny-1", false, "  ")));
        verify(repo, never()).save(any(User.class));
    }

    @Test
    void validInviteIsConsumedForSavedAccount() {
        when(invites.consume(eq("ABCD-EFGH-JKMN"), any(User.class))).thenReturn(true);
        User user = withInvites().register("anna", "haslo-anny-1", false, "ABCD-EFGH-JKMN");
        assertEquals(Role.USER, user.getRole());
        verify(invites).consume("ABCD-EFGH-JKMN", user);
    }

    @Test
    void invalidInviteFailsRegistration() {
        when(invites.consume(any(), any(User.class))).thenReturn(false);
        assertThrows(AuthService.InvalidInviteException.class,
                () -> withInvites().register("anna", "haslo-anny-1", false, "ZLY-KOD"));
    }

    @Test
    void firstAccountAndDemoClaimNeedNoInvite() {
        when(repo.count()).thenReturn(0L);
        AuthService fresh = withInvites();
        assertFalse(fresh.inviteRequired());
        assertEquals(Role.OWNER, fresh.register("admin", "haslo-admina", false, null).getRole());

        when(repo.count()).thenReturn(1L);
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        assertSame(demo, withInvites().register("grzegorz", "tajne-haslo", true, null));
        verify(invites, never()).consume(any(), any());
    }

    @Test
    void validation() {
        AuthService auth = service(true, true);
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.register("ab", "haslo-dlugie", false, null)));
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.register("zła nazwa", "haslo-dlugie", false, null)));
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.register("anna", "krotkie", false, null)));
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.register("anna", "ą".repeat(37), false, null)));
    }

    @Test
    void passwordChangeNeedsCurrentPassword() {
        User user = new User();
        user.setPasswordHash(encoder.encode("stare-haslo"));
        AuthService auth = service(true, true);

        assertThrows(AuthService.WrongPasswordException.class,
                () -> auth.changePassword(user, "zle-haslo", "nowe-haslo"));
        assertThrows(AuthService.WrongPasswordException.class, () -> auth.changePassword(user, null, "nowe-haslo"));
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.changePassword(user, "stare-haslo", "krotkie")));
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.changePassword(user, "stare-haslo", "stare-haslo")));
        assertTrue(encoder.matches("stare-haslo", user.getPasswordHash()));
        verify(repo, never()).save(any());

        auth.changePassword(user, "stare-haslo", "nowe-haslo");
        assertTrue(encoder.matches("nowe-haslo", user.getPasswordHash()));
        verify(repo).save(user);
    }
}
