package com.mojelingo.feedback;

import java.time.Instant;

import com.fasterxml.jackson.annotation.JsonRawValue;

/** Uwaga albo zgloszenie; context - obiekt JSON z miejscem zgloszenia (ksztalt zna frontend). */
public record FeedbackDto(long id, String username, String kind, String text, @JsonRawValue String context,
        Instant createdAt, Instant doneAt) {
}
