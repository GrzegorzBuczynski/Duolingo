# Fiszki: kontenery i przebiegi

> **W skrócie:** 4 kontenery bez dat: K1 w każdym przebiegu, K2 co 2., K3 co 4., K4 co 8.; trafienie → wyżej, pomyłka → K1;
> K1 dopełniany nowymi do maksimum (domyślnie 20). Fiszki i pary zmieniają kontenery, wpisywanie nie.
> Reguły: `BoxPolicy`, plan przebiegu: `RoundPlanner`. Czytaj przy zmianach logiki nauki lub API fiszek.

System Leitnera oparty o **częstotliwość** (nie o daty).

## Reguły

- **4 kontenery.** Trafienie („Znam”) przenosi kartę do kontenera wyżej (w 4. zostaje),
  pomyłka („Nie znam”) — do kontenera 1.
- **Przebieg** to jedno przejście przez kontenery, które są w nim „na kolejce”:

  | Kontener | Kiedy wraca | Przebiegi (przykład) |
  |---|---|---|
  | 1 | w każdym przebiegu | 1, 2, 3, 4, 5, 6, 7, 8… |
  | 2 | po dwóch przebiegach kontenera 1 | 2, 4, 6, 8… |
  | 3 | po dwóch przebiegach kontenera 2 | 4, 8, 12… |
  | 4 | po dwóch przebiegach kontenera 3 | 8, 16… |

  Kolejność w przebiegu: kontener 1, potem 2, 3, 4. **Każda karta raz na przebieg** — karta awansowana
  z 1 do 2 nie pojawi się w tym samym przebiegu drugi raz.
- **Kontener 1 ma maksimum** (Ustawienia → „Maksimum kontenera 1”, 1–100, domyślnie 20). Na starcie każdego przebiegu jest dopełniany
  nowymi słowami (w kolejności talii) do pojemności. Pozostałe kontenery nie mają limitu.
  Pomyłki z wyższych kontenerów mogą przepełnić kontener 1 — wtedy po prostu nie dochodzą nowe słowa.
- Pusty przebieg jest pomijany (np. kontener 1 pusty, brak nowych słów → od razu przebieg z kontenerem 2).
- **Wybrany kontener:** dotknięcie kafelka kontenera (na ekranie fiszek albo na liście talii w Fiszkach
  i Parach) uruchamia wszystkie jego karty od początku, niezależnie od przebiegu. Odpowiedzi działają tak samo
  (awans / powrót do 1). „Wróć do przebiegu” wraca do trybu automatycznego.
- **Wyrzuć z nauki** (z potwierdzeniem) — karta znika z przebiegów i trafia do listy „Wyrzucone”
  talii; „Przywróć” wkłada ją do kontenera 1 (pojawi się jeszcze w bieżącym przebiegu).

## Lista talii

Przypięte talie z kontenerami na wierzchu, pozostałe na rozwijanej liście z pinezkami —
szczegóły w [interfejs.md](interfejs.md#lista-talii).

## Ćwiczenia z talii

**Pary** korzystają z tych samych kontenerów co fiszki: karty pochodzą z bieżącego przebiegu (albo z wybranego
kontenera na liście talii w Parach), po 5 par w zestawie, 3 zestawy na rundę. Para dopasowana bez pomyłki
działa jak „Znam” (kontener wyżej), para, której słowo brało udział w błędnej próbie — jak „Nie znam”
(kontener 1). Każda karta jest odhaczana w przebiegu tak samo jak w fiszkach.
W parach nie ma „Sprawdź”: po dopasowaniu wszystkich par pojawia się doping i aktywne „Dalej”;
kliknięcie „Dalej” wcześniej pokazuje podpowiedź „Dopasuj wszystkie pary, zanim przejdziesz dalej”.

**Wpisywanie** losuje karty z talii (najpierw te w nauce, potem nowe) i **nie zmienia kontenerów**.

## Audio

Karty kursów słownictwa mają nagrania (przycisk ▶ na stronie karty z nagraniem). Po odwróceniu karty
nagranie języka nauki odtwarza się samo (Ustawienia → „Odtwarzaj nagranie po odwróceniu karty”).

## W kodzie

| Co | Gdzie |
|---|---|
| reguły (awans, który kontener w którym przebiegu, pojemność) | `backend/.../flashcards/BoxPolicy.java` |
| plan przebiegu (dopełnienie K1, kolejka, przeskok pustych) | `RoundPlanner.java` (czysta logika, testy w `RoundPlannerTest`) |
| sesja (fiszki i pary), wybrany kontener, karty do Wpisywania | `FlashcardSessionService.java` |
| odpowiedź, wyrzucenie, przywrócenie | `FlashcardService.java` |
| liczniki do UI | `FlashcardStatsService.java` |
| stan karty / numer przebiegu | tabele `flashcard_state` (`box`, `last_round`, `excluded`), `deck_progress` (`round_no`) |
| UI fiszek | `frontend/src/pages/Flashcards.jsx`, `hooks/useDeckSession.js`, `components/flashcards/` |
| UI par (wynik pary → `answer`) | `frontend/src/pages/Practice.jsx`, `components/quiz/MatchingPairs.jsx` |

Równoległe wywołania sesji tej samej talii (podwójne kliknięcie, dwie karty przeglądarki) są szeregowane
blokadą wiersza `deck_progress` (`SELECT … FOR UPDATE`), więc kontener 1 nie jest dopełniany dwa razy.

## API

```
POST /api/flashcards/{kurs}/{talia}/session?capacity=20        → bieżący przebieg {round, boxes, cards} (fiszki i pary)
POST /api/flashcards/{kurs}/{talia}/session?box=2              → wszystkie karty kontenera 2
POST /api/flashcards/{kurs}/{talia}/answer   {cardId, known}   → {cardId, box, excluded} (fiszka albo para)
POST /api/flashcards/{kurs}/{talia}/exclude  {cardId}
POST /api/flashcards/{kurs}/{talia}/restore  {cardId}
GET  /api/flashcards/{kurs}/{talia}/excluded                   → wyrzucone karty
GET  /api/flashcards/{kurs}/{talia}/practice?limit=10          → losowe karty do Wpisywania (bez zmian w kontenerach)
GET  /api/flashcards/{kurs}/{talia}/stats?capacity=20          → {total, newCards, boxes, excluded, round, roundBoxes, remaining, lastReviewedAt}
GET  /api/flashcards/{kurs}/stats?capacity=20                  → to samo dla wszystkich talii kursu
```

Reset postępu fiszek (dev): `DELETE FROM flashcard_state; DELETE FROM deck_progress;` —
patrz [uruchamianie.md](uruchamianie.md#baza-danych). Pojedyncza talia: `WHERE deck_id = '<id talii>'`.
