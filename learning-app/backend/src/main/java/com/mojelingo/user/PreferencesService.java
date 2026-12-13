package com.mojelingo.user;

import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/** Dokument ustawien konta: dowolny obiekt JSON (ksztalt zna frontend), z limitem rozmiaru. */
@Service
public class PreferencesService {

    static final int MAX_BYTES = 64 * 1024;

    private final UserPreferencesRepository repository;
    private final ObjectMapper mapper;

    public PreferencesService(UserPreferencesRepository repository, ObjectMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    /** Zapisane ustawienia albo pusto, gdy konto jeszcze ich nie zapisalo. */
    @Transactional(readOnly = true)
    public Optional<JsonNode> get(User user) {
        return repository.findById(user.getId()).map(p -> {
            try {
                return mapper.readTree(p.getData());
            } catch (JsonProcessingException e) {
                throw new IllegalStateException("Uszkodzone ustawienia uzytkownika " + user.getId(), e);
            }
        });
    }

    @Transactional
    public void save(User user, JsonNode data) {
        if (data == null || !data.isObject()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ustawienia muszą być obiektem JSON");
        }
        String json = data.toString();
        if (json.length() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Za duże ustawienia");
        }
        repository.findById(user.getId()).ifPresentOrElse(
                p -> p.update(json),
                () -> repository.save(new UserPreferences(user.getId(), json)));
    }
}
