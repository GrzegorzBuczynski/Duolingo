package com.mojelingo.content.dto;

import java.util.Map;

/**
 * Nagrania obcych tekstow lekcji (tools/tts.js): tekst -> plik w media/. Slowa i zdania lekcji z plikow:
 * content/&lt;kurs&gt;/lesson-audio.json; slowa kafelkow: content/words/&lt;jezyk&gt;.json (klucz malymi literami).
 */
public record LessonAudioDto(Map<String, String> texts) {
}
