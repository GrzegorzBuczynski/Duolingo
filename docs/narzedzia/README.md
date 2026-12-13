# Narzędzia CLI

> **W skrócie:** Cztery CLI w `learning-app/tools/` (uruchamiane z `learning-app/`): `audio.js` (okładki, AAC mono),
> `vocab.js` (zestawy słownictwa), `decks.js` (talie JSON), `course.js` (duplikaty w kursie, kolektory).
> Wymagają Node 18+, audio także ffmpeg. Jak budować dane: [datasety.md](datasety.md).

Wszystkie narzędzia są w `learning-app/tools/`, nie mają zależności npm i uruchamia się je
**z katalogu `learning-app`**:

```bash
cd learning-app
node tools/<narzędzie>.js <komenda> [argumenty]
```

| Narzędzie | Do czego | Dokumentacja |
|---|---|---|
| `tools/audio.js` | `strip` — usuwa okładki z mp3; `build` — konwersja do AAC mono + manifest | [audio.md](audio.md) |
| `tools/vocab.js` | `build` — buduje zestaw słownictwa (pojęcia w wielu językach + audio); `check` | [slownictwo.md](slownictwo.md) |
| `tools/decks.js` | `check`/`fix`/`add`/`remove` — talie fiszek z plików JSON | [talie.md](talie.md) |
| `tools/tts.js` | `check` — słowniczki opowieści; `stories` — nagrania zdań i słów; `cards` — własne nagrania kart kursu (głos Windows) | [opowiesci.md](opowiesci.md) |
| `tools/course.js` | `check` — duplikaty między podgrupami kursu, kolektory, limit 1000; `decks`; `dedupe` — scalanie z przeniesieniem postępu | [datasety.md](datasety.md) |

## Wymagania

- **Node.js 18+** (sprawdzone na 25).
- **ffmpeg i ffprobe w PATH** — tylko dla `audio.js`. Na Windows:
  `winget install Gyan.FFmpeg` (potem nowy terminal), sprawdzenie: `ffmpeg -version`.

## Gdzie są dane

| Katalog | Zawartość | W gicie? |
|---|---|---|
| `data/<zestaw>/` | oryginalne mp3 (np. `data/hiszpanski_slownictwo_1/01 Charakter/0001 el carácter.mp3`) | nie |
| `data/backups/` | kopie bazy (`pg_dump`) | nie |
| `learning-app/media/<język>/<zestaw>/` | nagrania po konwersji (`0001.611dcdd1.m4a`) + manifest `index.json` | nie |
| `learning-app/tools/vocab/<zestaw>.txt` | tabela pojęć (źródło prawdy tłumaczeń) | **tak** |
| `backend/src/main/resources/content/` | treść kursów: lekcje, talie, zbudowane zestawy słownictwa | **tak** |

`data/` i `media/` są poza gitem (rozmiar, licencja nagrań). Po świeżym klonie repo trzeba
odtworzyć `media/` z oryginałów — [audio.md](audio.md#pełny-proces-od-zera).

## Kody wyjścia

Każde narzędzie kończy się kodem `0` (OK) albo `1` (znalezione problemy / błędy) —
można je łączyć w skryptach: `node tools/vocab.js check && node tools/decks.js check && node tools/course.js check`.
