package com.mojelingo.feedback;

import java.time.Instant;

import com.fasterxml.jackson.annotation.JsonRawValue;

/**
 * Uwaga albo zgloszenie; context - obiekt JSON z miejscem zgloszenia (ksztalt zna frontend).
 * outcome - fixed / rejected po rozpatrzeniu; trust - zaufanie konta: low / normal / high (widok feedback_trust).
 */
public record FeedbackDto(long id, String username, String kind, String text, @JsonRawValue String context,
        Instant createdAt, Instant doneAt, String outcome, String trust) {
}
