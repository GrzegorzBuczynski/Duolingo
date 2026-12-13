package com.mojelingo.user;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Zrodlo biezacego uzytkownika dla serwisow.
 * Do czasu logowania zwraca konto demo; potem - uzytkownika z SecurityContext.
 */
@Component
public class CurrentUser {

    private final UserRepository userRepository;

    public CurrentUser(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User require() {
        return userRepository.findByUsername(DemoUserInitializer.DEMO_USERNAME)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Brak użytkownika"));
    }
}
