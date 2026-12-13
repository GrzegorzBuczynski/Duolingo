package com.mojelingo.config;

import java.time.Clock;
import java.time.ZoneId;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Zegar w strefie uzytkownikow - "dzis" dla terminow powtorek fiszek. */
@Configuration
public class TimeConfig {

    @Bean
    public Clock clock(@Value("${app.timezone:Europe/Warsaw}") String zone) {
        return Clock.system(ZoneId.of(zone));
    }
}
