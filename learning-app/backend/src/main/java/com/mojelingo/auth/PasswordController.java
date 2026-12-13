package com.mojelingo.auth;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.user.CurrentUser;
import com.mojelingo.user.User;

import jakarta.servlet.http.HttpServletRequest;

/** Zmiana hasla zalogowanego konta; po zmianie pozostale sesje konta (inne urzadzenia) sa wylogowane. */
@RestController
@RequestMapping("/api/users/me/password")
public class PasswordController {

    public record ChangePasswordRequest(String currentPassword, String newPassword) {
    }

    private final AuthService authService;
    private final CurrentUser currentUser;
    private final LoginAttempts attempts;
    private final FindByIndexNameSessionRepository<? extends Session> sessions;

    public PasswordController(AuthService authService, CurrentUser currentUser, LoginAttempts attempts,
            FindByIndexNameSessionRepository<? extends Session> sessions) {
        this.authService = authService;
        this.currentUser = currentUser;
        this.attempts = attempts;
        this.sessions = sessions;
    }

    @PutMapping
    public ResponseEntity<Void> change(@RequestBody ChangePasswordRequest body, HttpServletRequest request) {
        User user = currentUser.require();
        String key = "password@" + user.getUsername();
        if (attempts.isLocked(key)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Za dużo nieudanych prób. Spróbuj ponownie za minutę.");
        }
        try {
            authService.changePassword(user, body.currentPassword(), body.newPassword());
        } catch (AuthService.WrongPasswordException e) {
            attempts.failed(key);
            throw e;
        }
        attempts.succeeded(key);
        String own = request.getSession().getId();
        sessions.findByPrincipalName(user.getUsername()).keySet().stream()
                .filter(id -> !id.equals(own))
                .forEach(sessions::deleteById);
        return ResponseEntity.noContent().build();
    }
}
