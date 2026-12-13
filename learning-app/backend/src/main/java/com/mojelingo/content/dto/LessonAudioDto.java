package com.mojelingo.content.dto;

import java.util.Map;

/** Nagrania obcych slow lekcji z plikow (content/&lt;kurs&gt;/lesson-audio.json, tools/tts.js lessons): tekst -> plik w media/. */
public record LessonAudioDto(Map<String, String> texts) {
}
