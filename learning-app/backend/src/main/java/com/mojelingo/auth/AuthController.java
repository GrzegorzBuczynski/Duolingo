package com.mojelingo.auth;

import java.util.List;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.mojelingo.user.Role;
import com.mojelingo.user.User;
import com.mojelingo.user.UserMeDto;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

/**
 * Logowanie i rejestracja (dostepne bez logowania). Sesja: po udanym logowaniu nowa sesja (ochrona przed
 * session fixation) z kontekstem bezpieczenstwa zapisanym w bazie (Spring Session JDBC).
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    /** Serwowane sa tylko wlasne nagrania (tools/tts.js: media/<jezyk>/tts/) - kazdy inny plik w media/ jest blokowany. */
    private static final Pattern OWN_MEDIA = Pattern.compile("^/media/[a-z]{2}/tts/[^/]+$");

    public record Credentials(String username, String password) {
    }

    public record RegisterRequest(String username, String password, boolean claimDemo, String inviteCode) {
    }

    public record AuthStatus(String username, boolean registrationOpen, boolean demoClaimable,
            boolean inviteRequired) {
    }

    private final AuthService authService;
    private final AuthenticationManager authenticationManager;
    private final UserDetailsService userDetailsService;
    private final SecurityContextRepository contextRepository;
    private final LoginAttempts attempts;

    public AuthController(AuthService authService, AuthenticationManager authenticationManager,
            UserDetailsService userDetailsService, SecurityContextRepository contextRepository,
            LoginAttempts attempts) {
        this.authService = authService;
        this.authenticationManager = authenticationManager;
        this.userDetailsService = userDetailsService;
        this.contextRepository = contextRepository;
        this.attempts = attempts;
    }

    /** Dla ekranu logowania: czy ktos jest zalogowany, czy mozna zalozyc konto / przejac konto demo. */
    @GetMapping("/status")
    public AuthStatus status() {
        Authentication auth = current();
        return new AuthStatus(auth == null ? null : auth.getName(), authService.registrationOpen(),
                authService.demoClaimable(), authService.inviteRequired());
    }

    @PostMapping("/login")
    public UserMeDto login(@RequestBody Credentials credentials, HttpServletRequest request,
            HttpServletResponse response) {
        String username = credentials.username() == null ? "" : credentials.username().trim();
        if (attempts.isLocked(username)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Za dużo nieudanych prób. Spróbuj ponownie za minutę.");
        }
        Authentication auth;
        try {
            auth = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(username, credentials.password()));
        } catch (AuthenticationException e) {
            attempts.failed(username);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Nieprawidłowa nazwa lub hasło");
        }
        attempts.succeeded(username);
        startSession(auth, request, response);
        boolean owner = auth.getAuthorities().stream().anyMatch(a -> "ROLE_OWNER".equals(a.getAuthority()));
        return new UserMeDto(auth.getName(), null, List.of(), owner ? Role.OWNER : Role.USER);
    }

    @PostMapping("/register")
    public UserMeDto register(@RequestBody RegisterRequest body, HttpServletRequest request,
            HttpServletResponse response) {
        // zgadywanie kodow: po LoginAttempts.MAX_FAILURES zlych kodach z jednego adresu - blokada rejestracji
        String key = "invite@" + request.getRemoteAddr();
        if (attempts.isLocked(key)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Za dużo nieudanych prób. Spróbuj ponownie za minutę.");
        }
        User user;
        try {
            user = authService.register(body.username(), body.password(), body.claimDemo(), body.inviteCode());
        } catch (AuthService.InvalidInviteException e) {
            attempts.failed(key);
            throw e;
        }
        UserDetails details = userDetailsService.loadUserByUsername(user.getUsername());
        startSession(UsernamePasswordAuthenticationToken.authenticated(details, null, details.getAuthorities()),
                request, response);
        return new UserMeDto(user.getUsername(), user.getLastCourseId(), List.of(), user.getRole());
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return ResponseEntity.noContent().build();
    }

    /**
     * nginx auth_request dla /media/: 204 - wolno, 401 - brak logowania, 403 - plik spoza wlasnych nagran.
     * X-Original-URI ustawia nginx (adres zadanego pliku).
     */
    @GetMapping("/media")
    public ResponseEntity<Void> media(@RequestHeader(name = "X-Original-URI", defaultValue = "") String uri) {
        Authentication auth = current();
        if (auth == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        String path = uri.split("\\?", 2)[0];
        return OWN_MEDIA.matcher(path).matches()
                ? ResponseEntity.noContent().build()
                : ResponseEntity.status(HttpStatus.FORBIDDEN).build();
    }

    private void startSession(Authentication auth, HttpServletRequest request, HttpServletResponse response) {
        HttpSession old = request.getSession(false);
        if (old != null) {
            old.invalidate();
        }
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, request, response);
    }

    private static Authentication current() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken ? null : auth;
    }
}
