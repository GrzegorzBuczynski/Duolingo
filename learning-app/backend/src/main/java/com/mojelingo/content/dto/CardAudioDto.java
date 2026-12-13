package com.mojelingo.content.dto;

import java.util.Map;

/**
 * Wlasne nagrania kart kursu (content/<kurs>/audio.json, tools/tts.js cards): karta -> sciezka w media/.
 * cards - tyl karty (jezyk nauki, glos voice), fronts - przod (gdy przod nie jest po polsku, np. hiszpanski
 * w fr_es; jezyk frontLang, glos frontVoice).
 * Maja pierwszenstwo przed nagraniami zestawu (licencjonowanymi FISZKI.pl - tylko dla wlasciciela).
 */
public record CardAudioDto(String lang, String voice, Map<String, String> cards, String frontLang, String frontVoice,
        Map<String, String> fronts) {

    public static final CardAudioDto NONE = new CardAudioDto(null, null, Map.of(), null, null, Map.of());

    public CardAudioDto {
        cards = cards == null ? Map.of() : cards;
        fronts = fronts == null ? Map.of() : fronts;
    }
}
