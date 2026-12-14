package com.mojelingo.content.dto;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;

/**
 * Pytanie lekcji (z pliku albo generowane z kart - LevelPath). prompt - naglowek nad pytaniem (np. "Przetlumacz");
 * audio/lang - nagranie i jezyk slowa w pytaniu "listening" (bez audio frontend czyta word glosem przegladarki);
 * word_blocks z audio = skladanie ze sluchu (word - caly tekst zdania);
 * pairAudio - nagrania slow par ([lewe, prawe] jak pairs, null = brak), odtwarzane po kliknieciu slowa;
 * optionAudio - nagrania odpowiedzi pytania wyboru (jak options, null = brak);
 * blockAudio - nagrania slow kafelkow (jak blocks, null = brak);
 * translation - tlumaczenie uslyszanego tekstu, pokazywane po sprawdzeniu odpowiedzi (zadania ze sluchu).
 */
public record QuestionDto(
        String type,
        String question,
        List<String> options,
        JsonNode correct,
        List<String> blocks,
        List<List<String>> pairs,
        String word,
        @JsonProperty("correct_order") List<String> correctOrder,
        @JsonInclude(JsonInclude.Include.NON_NULL) String prompt,
        @JsonInclude(JsonInclude.Include.NON_NULL) String audio,
        @JsonInclude(JsonInclude.Include.NON_NULL) String lang,
        @JsonInclude(JsonInclude.Include.NON_NULL) List<List<String>> pairAudio,
        @JsonInclude(JsonInclude.Include.NON_NULL) List<String> optionAudio,
        @JsonInclude(JsonInclude.Include.NON_NULL) List<String> blockAudio,
        @JsonInclude(JsonInclude.Include.NON_NULL) String translation) {

    /** Pytanie bez tlumaczenia do pokazania po odpowiedzi. */
    public QuestionDto(String type, String question, List<String> options, JsonNode correct, List<String> blocks,
            List<List<String>> pairs, String word, List<String> correctOrder, String prompt, String audio, String lang,
            List<List<String>> pairAudio, List<String> optionAudio, List<String> blockAudio) {
        this(type, question, options, correct, blocks, pairs, word, correctOrder, prompt, audio, lang, pairAudio,
                optionAudio, blockAudio, null);
    }
}
