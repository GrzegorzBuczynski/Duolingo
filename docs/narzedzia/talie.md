# Narzędzie do zarządzania taliami fiszek (`tools/decks.js`)

> **W skrócie:** Talie z plików JSON (dziś angielskie podgrupy „… (więcej)” w `english/decks/wiecej/`, ID talii
> `english-wiecej-NN`): `node tools/decks.js check|fix|add|remove`.
> ID kart nietykalne; `check` jako bramka przed commitem; po zmianie restart backendu. Duplikaty ze słownictwem
> kursu: `node tools/course.js dedupe` ([datasety.md](datasety.md)).

CLI do tworzenia, sprawdzania i utrzymywania plików talii. Talia należy do kursu:
plik leży w `backend/src/main/resources/content/<kurs>/decks/` i jest podpięty w
`content/<kurs>/course.json` (sekcja `decks`). Kolejność kursów: `content/index.json`.
Zero zależności — wystarczy Node.js (18+).

> Dotyczy talii z **plików JSON** (angielskie `english-wiecej-01` … `-26`; 2026-12-13 dawne `deck_1` „Podstawy”
> podzielono na nie po usunięciu duplikatów ze słownictwem, a `deck_2` „Czasowniki” w całości trafiła do słownictwa).
> Talie kursów słownictwa
> (hiszpański, francuski…) powstają z zestawów pojęć — patrz [slownictwo.md](slownictwo.md).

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

Sprawdza **wszystkie** talie podpięte w kursach:
- czy każdy kurs z `index.json` ma `course.json` z pasującym `id`,
- czy pliki talii z `course.json` istnieją, a pliki w `<kurs>/decks/` są gdzieś podpięte,
- czy ID talii jest unikalne **między kursami** (stan fiszek w bazie nie zna kursu),
- poprawność JSON,
- karty bez `id` oraz zdublowane `id` (w obrębie pliku),
- duplikaty `front` **wewnątrz** pliku (porównanie znormalizowane: wielkość liter,
  spacje i trim są ignorowane),
- duplikaty **między plikami** (to samo słowo w dwóch talii) — duplikaty z kategoriami słownictwa sprawdza
  `tools/course.js check`,
- statystyki: liczba kart, brakujące ID, ustawione języki.

Przykładowy wynik:

```
english/decks/deck_1.json: 1006 kart | brakID=0 | jezyki=pl/en
english/decks/deck_2.json: 30 kart | brakID=0 | jezyki=pl/en
[DUP MIEDZY PLIKAMI] "kot" w: english/decks/deck_1.json, english/decks/deck_2.json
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
3. nadanie ID kartom, które ich nie mają (prefiks z nazwy pliku: `deck_1` → `d1_0001`, `wiecej_01` → `w01_0001`).

### `add` — dodanie karty

```bash
node tools/decks.js add english-wiecej-01 "kot" "cat"
node tools/decks.js add english-wiecej-01 "kot" "cat" --force   # wymusza mimo duplikatu
```

- Odmawia, jeśli `front` już istnieje **w dowolnej talii** (podaje, w której).
- `--force` pozwala dodać mimo to (przydatne, gdy to samo słowo celowo jest w dwóch zestawach).
- ID nadawane automatycznie (wolny numer z prefiksem talii).

### `remove` — usunięcie karty

```bash
node tools/decks.js remove english-wiecej-01 "kot"
```

- Usuwa **wszystkie** karty o znormalizowanym `front` równym podanemu.
- Komunikat mówi, ile kart usunięto.

### Statystyki

Statystyki są częścią `check` (liczba kart i rozkład języków). Postęp użytkownika
(kontenery 1–4, na dziś, nowe, wyrzucone) widzisz w aplikacji (Fiszki, Postęp) lub przez API:

```
GET /api/flashcards/<kurs>/stats            # wszystkie talie kursu
GET /api/flashcards/<kurs>/<talia>/stats
```

Reguły kontenerów i przebiegów: [../fiszki.md](../fiszki.md).

---

## Ważne zasady i pułapki

1. **ID = tożsamość postępu.** Usunięcie karty usuwa też sens jej dotychczasowego stanu
   (w bazie pozostaje „osierocony" wpis — nieszkodliwy, ale statystyki lekko skrzywione).
   Duplikat usuwaj przez `course.js dedupe ... --sql`, który przenosi postęp na kartę, która zostaje.
   Ponowne `add` tego samego słowa może odzyskać stare ID (jeśli nikt inny go nie zajął)
   — wtedy postęp wraca automatycznie.
2. **Nie edytuj plików talii ręcznie w połowie sesji użytkowników** — backend czyta treść
   przy starcie; po zmianach zrestartuj kontener:
   `docker compose -f learning-app/infra/docker-compose.dev.yml restart backend`
3. **Duplikaty między taliami** raportuje `check` (pliki) i `course.js check` (cały kurs); `decks.js` celowo
   nie usuwa ich automatycznie — do scalania służy `course.js dedupe` ([datasety.md](datasety.md#przepisy)).
4. **Kolejność kart w pliku** = kolejność wprowadzania nowych słów. Nie ma znaczenia
   dla poprawności postępu, ale decyduje, które słowa pojawią się jako nowe najpierw.
5. **ID talii unikalne globalnie** — backend odmówi startu przy duplikacie (`check` też go zgłosi).

## Typowe scenariusze

### Nowa talia od zera

Utwórz plik `content/<kurs>/decks/deck_3.json`:

```json
{
    "deckTitle": "Nazwa talii",
    "frontLang": "pl",
    "backLang": "en",
    "cards": []
}
```

Podepnij talię w `content/<kurs>/course.json`:
`{ "id": "deck_3", "title": "Nazwa", "file": "decks/deck_3.json" }` (sekcja `decks`),
potem dodawaj karty narzędziem (`add deck_3 ...` nada ID). Na koniec: `node tools/decks.js check`.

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
  psql -U admin -d app -c 'DELETE FROM flashcard_state;' -c 'DELETE FROM deck_progress;'
```

Jeden kurs: `WHERE course_id = '<kurs>'` dla `flashcard_state` (stan kart jest wspólny dla talii kursu)
i `WHERE deck_id LIKE '<kurs>-%'` (plus talie z plików kursu) dla `deck_progress`. **Najpierw zrób kopię bazy**
([uruchamianie.md](../uruchamianie.md#kopie-bazy)) — to są dane użytkownika.

Nie usuwaj tabel (`DROP TABLE`) — schemat zmienia wyłącznie Flyway
(`backend/src/main/resources/db/migration`), a Hibernate przy starcie tylko go sprawdza.

### Planowany import z napisów / API

Docelowo: skrypt ETL parsuje `.srt` → filtr częstotliwości → `add` hurtowo.
`check` zostaje bramką jakości przed commitem.

