package com.mojelingo.content;

import java.io.IOException;
import java.io.InputStream;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * Wspolny loader plikow JSON z classpath (content/).
 */
@Component
public class JsonLoader {

    private final ObjectMapper mapper;

    public JsonLoader(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    public boolean exists(String path) {
        return getClass().getResource(path) != null;
    }

    public <T> T read(String path, Class<T> type) {
        try (InputStream in = getClass().getResourceAsStream(path)) {
            if (in == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Brak pliku: " + path);
            }
            return mapper.readValue(in, type);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Błąd parsowania: " + path);
        }
    }
}
