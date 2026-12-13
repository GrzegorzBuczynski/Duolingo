package com.mojelingo.content.dto;

import java.util.Map;

/**
 * Wlasne nagrania kart kursu (content/<kurs>/audio.json, tools/tts.js cards): karta -> sciezka w media/.
 * Maja pierwszenstwo przed nagraniami zestawu (licencjonowanymi FISZKI.pl - tylko dla wlasciciela).
 */
public record CardAudioDto(String lang, String voice, Map<String, String> cards) {
}
