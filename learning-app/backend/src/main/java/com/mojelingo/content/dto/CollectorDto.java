package com.mojelingo.content.dto;

import java.util.List;

/**
 * Manifest kolektora (content/collectors/<nazwa>.json): talia zbiorcza zlozona z kart podgrup.
 * parts - podgrupy w kolejnosci wprowadzania nowych kart: "<zestaw>/<kategoria>" (talia slownictwa,
 * np. "slownictwo_1/49") albo ID talii z pliku (np. "deck_1"). Podgrupy, ktorych kurs nie ma, sa pomijane.
 */
public record CollectorDto(String title, List<String> parts) {
}
