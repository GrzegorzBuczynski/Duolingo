# Nagrania audio (`tools/audio.js`)

> **W skrócie:** `node tools/audio.js build ../data/<zestaw> --lang <kod> --set <zestaw>` → AAC 48 kbps mono z hashem w nazwie
> w `learning-app/media/` (poza gitem) + manifest; potem `vocab.js build`. Serwuje nginx `/media/` z cache na rok.

Nagrania słówek przechodzą trzy kroki:

```
data/<zestaw>/*.mp3  ──strip──▶  mp3 bez okładek  ──build──▶  media/<język>/<zestaw>/*.m4a + index.json
                                                                     │
                                       tools/vocab.js build ◀────────┘  (adresy plików trafiają do treści)
                                                                     │
                                       nginx /media/ ◀───────────────┘  (przeglądarka pobiera raz, cache na rok)
```

Wymagane: ffmpeg i ffprobe w PATH (patrz [README](README.md#wymagania)). Komendy z katalogu `learning-app`.

## Struktura źródła

```
data/hiszpanski_slownictwo_1/
  01 Charakter/
    0001 el carácter.mp3
    0002 bueno.mp3
  02 Czas/
    0013 el tiempo.mp3
```

- katalog kategorii: `<numer> <nazwa>` (np. `01 Charakter`),
- plik: `<4 cyfry> <tekst>.mp3` — numer jest unikalny w całym zestawie, tekst to słowo w języku nagrania,
- inne pliki (np. `Thumbs.db`) są ignorowane.

## 1. `strip` — usuwanie okładek (opcjonalnie)

Pliki z zestawów FISZKI.pl miały osadzoną okładkę JPEG 1400×1400 (~120 KB w każdym pliku).
`strip` usuwa ją **bezstratnie** (strumień audio jest kopiowany, tagi tekstowe zostają) i kasuje `Thumbs.db`.

```bash
node tools/audio.js strip ../data/hiszpanski_slownictwo_1 --dry-run   # tylko policz
node tools/audio.js strip ../data/hiszpanski_slownictwo_1             # wykonaj
node tools/audio.js strip ../data                                     # wszystkie zestawy naraz
```

- Każdy plik jest najpierw zapisywany jako `*.strip.tmp.mp3` i podmieniany dopiero po weryfikacji
  (tylko strumienie audio, ta sama długość ±0,1 s). Pozostałości po przerwanym uruchomieniu znikają przy następnym.
- Ponowne uruchomienie pomija pliki bez okładki.
- `build` i tak nie przenosi okładek, więc `strip` służy głównie oszczędzeniu miejsca na dysku.

## 2. `build` — konwersja do AAC mono

```bash
node tools/audio.js build ../data/hiszpanski_slownictwo_1 --lang es --set slownictwo_1
node tools/audio.js build ../data/francuski_slownictwo_1  --lang fr --set slownictwo_1
```

| Opcja | Domyślnie | Znaczenie |
|---|---|---|
| `--lang` | — (wymagane) | kod języka nagrań: `es`, `fr`, `en`… (`[a-z0-9_-]`) |
| `--set` | — (wymagane) | ID zestawu — **to samo dla wszystkich języków jednego zestawu** (np. `slownictwo_1`) |
| `--bitrate` | `48k` | bitrate AAC; dla mowy mono 48k brzmi czysto |
| `--jobs` | liczba rdzeni − 1 | ile plików konwertować równolegle |
| `--out` | `learning-app/media` | katalog wyjściowy |

Co robi dla każdego pliku:

```bash
ffmpeg -i "<źródło>.mp3" -vn -map 0:a:0 -ac 1 -c:a aac -b:a 48k -map_metadata -1 -movflags +faststart <tmp>.m4a
```

- `-ac 1` — mono, `-c:a aac -b:a 48k` — AAC 48 kbps (gra w każdej przeglądarce, także Safari na iOS),
- `-vn -map_metadata -1` — bez okładki i tagów, `+faststart` — odtwarzanie startuje przed pobraniem całości,
- wynik dostaje nazwę z hashem treści: `0001.611dcdd1.m4a` — dzięki temu przeglądarka może go trzymać
  w cache bez końca, a zmiana nagrania daje nową nazwę (stary plik jest kasowany),
- powstaje manifest `media/<lang>/<set>/index.json`: numer, kategoria, tekst, plik, długość.

**Przyrostowo:** ponowne uruchomienie konwertuje tylko pliki zmienione od ostatniego razu
(rozmiar/data źródła, bitrate). Pliki usunięte ze źródła znikają też z `media/`.

Wynik dla zestawów `slownictwo_1`: 1040 + 1040 plików, **323 MB → 41 MB (es) i 45 MB (fr)**.

### Konwersja pojedynczego pliku ręcznie

```bash
ffmpeg -i wejscie.mp3 -vn -ac 1 -c:a aac -b:a 48k -map_metadata -1 -movflags +faststart wyjscie.m4a
ffprobe -v error -show_entries stream=codec_name,channels,bit_rate -of csv=p=0 wyjscie.m4a   # aac,1,...
```

## 3. Po konwersji

1. Zbuduj zestaw słownictwa, żeby treść znała nowe nazwy plików:
   `node tools/vocab.js build slownictwo_1` ([slownictwo.md](slownictwo.md)).
2. Zrestartuj backend (czyta treść przy starcie):
   `docker compose -f learning-app/infra/docker-compose.dev.yml restart backend`.

## Pełny proces od zera

Po świeżym klonie repo (`media/` nie jest w gicie) albo na nowym serwerze:

```bash
cd learning-app
node tools/audio.js build ../data/hiszpanski_slownictwo_1 --lang es --set slownictwo_1
node tools/audio.js build ../data/francuski_slownictwo_1  --lang fr --set slownictwo_1
node tools/vocab.js check        # "brak plikow audio: 0" = treść i media się zgadzają
```

Hash w nazwie zależy od zawartości pliku, więc ta sama wersja ffmpeg da te same nazwy co w treści.
Jeśli `vocab.js check` zgłosi brakujące pliki (inna wersja ffmpeg = inne bajty), przebuduj treść:
`node tools/vocab.js build slownictwo_1`.

## Jak nagrania docierają do przeglądarki

- Karta fiszki ma pola `audioFront`/`audioBack`, np. `/media/fr/slownictwo_1/0014.db4542ec.m4a`
  (prefiks z `app.media-base-url`, domyślnie `/media/`, zmienna środowiskowa `MEDIA_BASE_URL`).
- Serwuje je **nginx** (`infra/nginx/media.conf`), nie Spring:
  `sendfile`, `open_file_cache`, `Cache-Control: public, max-age=31536000, immutable`.
  Często używane pliki trzyma w RAM page cache systemu — nie trzeba niczego ładować ręcznie.
  Manifesty `index.json` są ukryte (404).
- **Dev:** kontener `media` (nginx z tą samą konfiguracją), Vite przekazuje do niego `/media`.
  **Prod:** ten sam blok `include`-owany w `infra/nginx/nginx.conf`, katalog `learning-app/media` montowany read-only.
- Przy większej skali wystarczy wrzucić `media/` do CDN/obiektowego storage i ustawić `MEDIA_BASE_URL`.

## Licencja nagrań

Zestawy `*_slownictwo_1` pochodzą z FISZKI.pl — tylko do użytku prywatnego właściciela.
Przed udostępnieniem aplikacji innym trzeba je zastąpić nagraniami generowanymi (TTS) —
wystarczy podmienić pliki w `data/<zestaw>/` (te same numery) i powtórzyć `build`.
Do tego czasu `/media/` ma być dostępne tylko po zalogowaniu (etap kont).
