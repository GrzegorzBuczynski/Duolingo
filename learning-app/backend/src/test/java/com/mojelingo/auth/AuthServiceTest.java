package com.mojelingo.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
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
    private User demo;

    @BeforeEach
    void setUp() {
        repo = mock(UserRepository.class);
        demo = new User();
        demo.setUsername("demo");
        demo.setRole(Role.OWNER);
        when(repo.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(repo.findByUsername(any())).thenReturn(Optional.empty());
        when(repo.count()).thenReturn(1L);
    }

    private AuthService service(boolean open, boolean claim) {
        return new AuthService(repo, encoder, open, claim);
    }

    private static HttpStatus status(Runnable r) {
        return HttpStatus.valueOf(assertThrows(ResponseStatusException.class, r::run).getStatusCode().value());
    }

    @Test
    void firstRegistrationTakesOverDemo() {
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        AuthService auth = service(true, true);
        assertTrue(auth.demoClaimable());

        User owner = auth.register("grzegorz", "tajne-haslo", true);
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

        User user = auth.register("ktos", "haslo-ktosia", true);
        assertNotEquals(demo, user);
        assertEquals(Role.USER, user.getRole());
    }

    @Test
    void withoutClaimNewUserAccount() {
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        User user = service(true, true).register("anna", "haslo-anny-1", false);
        assertNotEquals(demo, user);
        assertEquals(Role.USER, user.getRole());
        assertEquals("demo", demo.getUsername());
    }

    @Test
    void claimDisabledInConfig() {
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        AuthService auth = service(true, false);
        assertFalse(auth.demoClaimable());
        assertEquals(Role.USER, auth.register("anna", "haslo-anny-1", true).getRole());
    }

    @Test
    void closedRegistrationStillAllowsDemoClaim() {
        assertEquals(HttpStatus.FORBIDDEN, status(() -> service(false, true).register("anna", "haslo-anny-1", false)));
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        assertEquals(Role.OWNER, service(false, true).register("grzegorz", "tajne-haslo", true).getRole());
    }

    @Test
    void takenUsernameIsConflict() {
        User other = new User();
        other.setUsername("anna");
        when(repo.findByUsername("anna")).thenReturn(Optional.of(other));
        assertEquals(HttpStatus.CONFLICT, status(() -> service(true, true).register("anna", "haslo-anny-1", false)));
    }

    @Test
    void claimingDemoMayKeepNameDemo() {
        when(repo.findByUsername("demo")).thenReturn(Optional.of(demo));
        assertSame(demo, service(true, true).register("demo", "nowe-haslo-1", true));
    }

    @Test
    void firstAccountOnFreshInstallIsOwner() {
        when(repo.count()).thenReturn(0L);
        assertEquals(Role.OWNER, service(true, true).register("admin", "haslo-admina", false).getRole());
    }

    @Test
    void validation() {
        AuthService auth = service(true, true);
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.register("ab", "haslo-dlugie", false)));
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.register("zła nazwa", "haslo-dlugie", false)));
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.register("anna", "krotkie", false)));
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> auth.register("anna", "ą".repeat(37), false)));
    }
}
