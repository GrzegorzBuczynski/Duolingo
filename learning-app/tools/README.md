# Narzędzie do zarządzania taliami fiszek (`tools/decks.js`)

CLI do tworzenia, sprawdzania i utrzymywania plików talii (`backend/src/main/resources/content/deck_*.json`).
Zero zależności — wystarczy Node.js (18+).

## Uruchamianie

Wszystkie komendy wykonuj z katalogu `learning-app`:

```bash
cd learning-app
node tools/decks.js <komenda> [argumenty]
```

---

## Format talii (obowiązujący)

```json
{
    "deckTitle": "Podstawy (1000 słów)",
    "frontLang": "pl",
    "backLang": "en",
    "cards": [
        { "id": "d1_0001", "front": "kot", "back": "cat" },
        { "id": "d1_0002", "front": "pies", "back": "dog" }
    ]
}
```

- **`id`** — stabilny identyfikator karty. Postęp użytkownika w bazie kluczuje się po nim,
  więc NIGDY nie zmieniaj wartości ID istniejących kart ręcznie.
- **`front` / `back`** — treść karty. Aplikacja jest uniwersalna: dla fiszek językowych
  to słowo/tłumaczenie, dla zestawów terminologicznych termin/definicja.
- **`frontLang` / `backLang`** — etykiety języków (np. `pl`/`en`) lub dowolne opisy
  (np. `termin`/`definicja`). Wyświetlane są w przyszłości w UI; narzędzie ich nie interpretuje.

---

## Komendy

### `check` — audyt wszystkich talii

```bash
node tools/decks.js check
```

Sprawdza **wszystkie** pliki `deck_*.json`:
- poprawność JSON,
- karty bez `id` oraz zdublowane `id` (w obrębie pliku),
- duplikaty `front` **wewnątrz** pliku (porównanie znormalizowane: wielkość liter,
  spacje i trim są ignorowane),
- duplikaty **między plikami** (to samo słowo w dwóch talii),
- statystyki: liczba kart, brakujące ID, ustawione języki.

Przykładowy wynik:

```
deck_1.json: 1006 kart | brakID=0 | jezyki=pl/en
deck_2.json: 30 kart | brakID=0 | jezyki=pl/en
[DUP MIEDZY PLIKAMI] "kot" w: deck_1.json, deck_2.json
Problemow: 1
```

Kod wyjścia: `0` = czysto, `1` = znaleziono problemy (wygodne do skryptów/CI).

### `fix` — migracja i naprawa

```bash
node tools/decks.js fix
```

Wykonuje na każdej talii:
1. migrację starego formatu (`pl`/`en`) → `front`/`back` + ustawienie języków (`pl`/`en`),
2. usunięcie duplikatów `front` w obrębie pliku (zostaje pierwsze wystąpienie),
3. nadanie ID kartom, które ich nie mają (prefiks z nazwy pliku: `deck_1` → `d1_0001`…).

### `add` — dodanie karty

```bash
node tools/decks.js add deck_1 "kot" "cat"
node tools/decks.js add deck_1 "kot" "cat" --force   # wymusza mimo duplikatu
```

- Odmawia, jeśli `front` już istnieje **w dowolnej talii** (podaje, w której).
- `--force` pozwala dodać mimo to (przydatne, gdy to samo słowo celowo jest w dwóch zestawach).
- ID nadawane automatycznie (wolny numer z prefiksem talii).

### `remove` — usunięcie karty

```bash
node tools/decks.js remove deck_1 "kot"
```

- Usuwa **wszystkie** karty o znormalizowanym `front` równym podanemu.
- Komunikat mówi, ile kart usunięto.

### Statystyki

Statystyki są częścią `check` (liczba kart i rozkład języków). Rozkład postępu
użytkownika po listach 1–5 widzisz w aplikacji (zakładki kontenerów) lub przez API:

```
GET /api/flashcards/<kurs>/<talia>/stats
```

---

## Ważne zasady i pułapki

1. **ID = tożsamość postępu.** Usunięcie karty usuwa też sens jej dotychczasowego stanu
   (w bazie pozostaje „osierocony" wpis — nieszkodliwy, ale statystyki lekko skrzywione).
   Ponowne `add` tego samego słowa może odzyskać stare ID (jeśli nikt inny go nie zajął)
   — wtedy postęp wraca automatycznie.
2. **Nie edytuj plików talii ręcznie w połowie sesji użytkowników** — backend czyta treść
   przy starcie; po zmianach zrestartuj kontener:
   `docker compose -f learning-app/infra/docker-compose.dev.yml restart backend`
3. **Duplikaty między taliami** raportuje `check`; decyzja (zostawić / usunąć / przenieść)
   należy do Ciebie — narzędzie celowo nie usuwa cross-file duplikatów automatycznie.
4. **Kolejność kart w pliku** = kolejność w sesji (w ramach jednej listy). Nie ma znaczenia
   dla poprawności postępu, ale wpływa na to, które 50 kart z listy 1 trafia do najbliższej sesji.

## Typowe scenariusze

### Nowa talia od zera

Utwórz plik `deck_3.json` w `backend/src/main/resources/content/`:

```json
{
    "deckTitle": "Nazwa talii",
    "frontLang": "pl",
    "backLang": "en",
    "cards": []
}
```

Dodaj kartę narzędziem (`add` nada ID), a talię podepnij w `manifest.json`
(w kursie, w sekcji `decks`). Na koniec: `node tools/decks.js check`.

### Zestaw terminologiczny (np. „android → system operacyjny")

```json
{
    "deckTitle": "Terminology",
    "frontLang": "termin",
    "backLang": "definicja",
    "cards": [{ "id": "dt_0001", "front": "android", "back": "system operacyjny" }]
}
```

### Reset postępu fiszek (dev)

```bash
docker compose -f learning-app/infra/docker-compose.dev.yml exec -T db \
  psql -U admin -d app -c 'DROP TABLE IF EXISTS flashcard_state;'
docker compose -f learning-app/infra/docker-compose.dev.yml restart backend
```

### Planowany import z napisów / API

Docelowo: skrypt ETL parsuje `.srt` → filtr częstotliwości → `add` hurtowo.
`check` zostaje bramką jakości przed commitem.
