package com.mojelingo.content.dto;

/** audioFront/audioBack - adres nagrania strony karty albo null (talie z plikow nie maja audio). */
public record CardDto(
        String id,
        String front,
        String back,
        String audioFront,
        String audioBack) {
}
