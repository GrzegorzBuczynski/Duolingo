# Fiszki: kontenery i przebiegi

> **W skrócie:** 4 kontenery bez dat: K1 w każdym przebiegu, K2 co 2., K3 co 4., K4 co 8.; trafienie → wyżej, pomyłka → K1;
> K1 dopełniany nowymi do maksimum (domyślnie 20). Fiszki i pary mają wspólne kontenery, wpisywanie — własne
> (osobna ścieżka postępu `track`: `CARDS` / `TYPE`).
> Stan karty jest wspólny dla kursu (kolektor = te same karty co podgrupy), przebiegi liczone per talia.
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
- **Kafelek kontenera 1** liczy też karty, które wejdą do niego na starcie najbliższego przebiegu (pole `refill`
  w statystykach), a wejście w „kontener 1” przed startem przebiegu najpierw go dopełnia.
- **Postęp wspólny dla kursu.** Stan karty (kontener, wyrzucenie) jest per (użytkownik, kurs, karta), więc słowo
  nauczone w kolektorze „Podstawy” jest nauczone też w swojej kategorii. Przebiegi są liczone osobno dla każdej talii:
  karta jest „pokazana w przebiegu r talii T”, gdy ostatnio pokazano ją w talii T (kolumna `deck_id`) w przebiegu r.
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
Gdy w przebiegu zostało mniej niż 5 kart (np. 1 karta z kontenera 2), Pary dostają je razem z kolejnym przebiegiem
(z dopełnionym K1) — sesja z `min=5`, `RoundPlanner.planAhead`. Wcześniej taka końcówka blokowała Pary komunikatem
„Za mało kart”.
W parach nie ma „Sprawdź”: po dopasowaniu wszystkich par pojawia się doping i aktywne „Dalej”;
kliknięcie „Dalej” wcześniej pokazuje podpowiedź „Dopasuj wszystkie pary, zanim przejdziesz dalej”.

**Wpisywanie** ma **własne kontenery i przebiegi** (ścieżka postępu `TYPE`, niezależna od Fiszek i Par — słowo
rozpoznawane nie musi być jeszcze umiane do wpisania). Reguły są te same: karty z bieżącego przebiegu (albo
z wybranego kontenera), po 10 na rundę, K1 dopełniany nowymi. Poprawna odpowiedź **za pierwszym podejściem** =
„Znam” (kontener wyżej), błąd = „Nie znam” (kontener 1); błędne pytanie i tak wraca na koniec kolejki rundy.
Własne „Wyrzuć z nauki…” (pod polem odpowiedzi, z potwierdzeniem) wyrzuca kartę tylko z Wpisywania; lista
`/decks/:talia/excluded?track=type` („Wyrzucone z wpisywania”) pozwala ją przywrócić.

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
| stan karty / numer przebiegu | tabele `flashcard_state` (`course_id`+`track`+`card_id`; `box`, `last_round`, `excluded`, `deck_id` = talia ostatniego pokazania), `deck_progress` (`round_no` per talia i `track`) |
| ścieżki postępu (fiszki+pary / wpisywanie) | `flashcards/Track.java` (`CARDS`, `TYPE`), parametr API `track` |
| kolektory (talie zbiorcze z podgrup) | `content/ContentService.java`, manifesty `content/collectors/*.json` |
| UI fiszek | `frontend/src/pages/Flashcards.jsx`, `hooks/useDeckSession.js`, `components/flashcards/` |
| UI par i wpisywania (wynik → `answer`) | `frontend/src/pages/Practice.jsx`, `components/quiz/MatchingPairs.jsx`, `hooks/useQuiz.js` (`onFirstResult`) |

Równoległe wywołania sesji tej samej talii (podwójne kliknięcie, dwie karty przeglądarki) są szeregowane
blokadą wiersza `deck_progress` (`SELECT … FOR UPDATE`), więc kontener 1 nie jest dopełniany dwa razy.

## API

Każde wywołanie przyjmuje `track=cards` (domyślnie: fiszki i pary) albo `track=type` (wpisywanie).

```
POST /api/flashcards/{kurs}/{talia}/session?capacity=20        → bieżący przebieg {round, boxes, cards} (fiszki)
POST /api/flashcards/{kurs}/{talia}/session?track=type         → bieżący przebieg wpisywania (własne kontenery)
POST /api/flashcards/{kurs}/{talia}/session?capacity=20&min=5  → j.w., końcówka przebiegu + następny przebieg (pary)
POST /api/flashcards/{kurs}/{talia}/session?box=2              → wszystkie karty kontenera 2 (box=1: najpierw dopełnienie)
POST /api/flashcards/{kurs}/{talia}/answer   {cardId, known}   → {cardId, box, excluded} (fiszka, para; ?track=type - wpisywanie)
POST /api/flashcards/{kurs}/{talia}/exclude  {cardId}
POST /api/flashcards/{kurs}/{talia}/restore  {cardId}
GET  /api/flashcards/{kurs}/{talia}/excluded                   → wyrzucone karty
GET  /api/flashcards/{kurs}/{talia}/stats?capacity=20          → {total, newCards, boxes, refill, excluded, round, roundBoxes, remaining, lastReviewedAt}
GET  /api/flashcards/{kurs}/stats?capacity=20                  → to samo dla wszystkich talii kursu
```

Reset postępu jednego kursu: Ustawienia → „Reset postępu kursu” (`DELETE /api/progress/{courseId}`). Reset postępu fiszek wszystkich (dev): `DELETE FROM flashcard_state; DELETE FROM deck_progress;` —
patrz [uruchamianie.md](uruchamianie.md#baza-danych). Jeden kurs: `WHERE course_id = '<kurs>'`
(stan kart jest wspólny dla wszystkich talii kursu).
