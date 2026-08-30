package com.mojelingo.user;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

/**
 * Tworzy użytkownika demo przy starcie aplikacji.
 * Do czasu wdrożenia pełnego logowania (JWT) wszyscy korzystają z tego konta.
 */
@Component
public class DemoUserInitializer implements CommandLineRunner {

    public static final String DEMO_USERNAME = "demo";

    private final UserRepository userRepository;

    public DemoUserInitializer(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public void run(String... args) {
        if (userRepository.findByUsername(DEMO_USERNAME).isEmpty()) {
            User demo = new User();
            demo.setUsername(DEMO_USERNAME);
            userRepository.save(demo);
        }
    }
}
