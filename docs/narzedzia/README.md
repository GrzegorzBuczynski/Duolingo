# Narzędzia CLI

> **W skrócie:** CLI w `learning-app/tools/` (uruchamiane z `learning-app/`): `vocab.js` (zestawy słownictwa),
> `decks.js` (talie JSON), `course.js` (duplikaty w kursie, kolektory, tracker), `tts.js` (nagrania).
> Wymagają Node 18+, nagrania także ffmpeg i Piper. Jak budować dane: [datasety.md](datasety.md).

Wszystkie narzędzia są w `learning-app/tools/`, nie mają zależności npm i uruchamia się je
**z katalogu `learning-app`**:

```bash
cd learning-app
node tools/<narzędzie>.js <komenda> [argumenty]
```

| Narzędzie | Do czego | Dokumentacja |
|---|---|---|
| `tools/vocab.js` | `build` — buduje zestaw słownictwa (pojęcia w wielu językach, nadaje ID nowym); `check` | [slownictwo.md](slownictwo.md) |
| `tools/levels.js` | `fill` / `check` — poziomy CEFR pojęć z list CEFR-J i Octanove | [slownictwo.md](slownictwo.md#format-tabeli-pojęć) |
| `tools/decks.js` | `check`/`fix`/`add`/`remove` — talie fiszek z plików JSON | [talie.md](talie.md) |
| `tools/tts.js` | `check` — słowniczki opowieści; `stories` — nagrania zdań i słów; `cards` — nagrania kart kursu (Piper / głos Windows) | [opowiesci.md](opowiesci.md) |
| `tools/verbs.js` | czasowniki: odmiana, przykłady, słowniczek, słowa opowieści, budowa `content/verbs` | [czasowniki.md](czasowniki.md) |
| `tools/reports.js` | naprawa zgłoszeń użytkowników: wymowa, literówki | [zgloszenia.md](zgloszenia.md) |
| `tools/course.js` | `check` — duplikaty między podgrupami kursu, kolektory, limit 1000; `decks`; `dedupe` — scalanie z przeniesieniem postępu | [datasety.md](datasety.md) |

## Wymagania

- **Node.js 18+** (sprawdzone na 25).
- Nagrania (`tts.js`): **ffmpeg w PATH**, dla FR/ES **Piper** (`pip install piper-tts` + modele w `data/piper/`,
  [opowiesci.md](opowiesci.md#nagrania-toolsttsjs)). ffmpeg na Windows:
  `winget install Gyan.FFmpeg` (potem nowy terminal), sprawdzenie: `ffmpeg -version`.

## Gdzie są dane

| Katalog | Zawartość | W gicie? |
|---|---|---|
| `data/<kurs>/tts/` | kopie nagrań kart i opowieści kursu (`index.json`: karta → tekst, plik) | nie |
| `data/piper/` | modele głosów Piper | nie |
| `data/zrodla/cefrj/` | listy CEFR-J i Octanove (poziomy słów) | nie |
| `data/backups/` | kopie bazy (`pg_dump`) | nie |
| `learning-app/media/<język>/tts/` | nagrania serwowane przez nginx (`<sha1>.m4a`) | nie |
| `learning-app/tools/vocab/<zestaw>.txt` | tabela pojęć (źródło prawdy tłumaczeń) | **tak** |
| `backend/src/main/resources/content/` | treść kursów: lekcje, talie, zbudowane zestawy słownictwa | **tak** |

`data/` i `media/` są poza gitem (rozmiar). Po świeżym klonie repo nagrania odtwarza `tts.js`
(te same teksty i głosy = te same pliki) — [opowiesci.md](opowiesci.md#nagrania-toolsttsjs).

## Kody wyjścia

Każde narzędzie kończy się kodem `0` (OK) albo `1` (znalezione problemy / błędy) —
można je łączyć w skryptach: `node tools/vocab.js check && node tools/decks.js check && node tools/course.js check`.
