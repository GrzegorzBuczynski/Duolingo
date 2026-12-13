# Opowieści i własne nagrania z generatora mowy (`tools/tts.js`)

> **W skrócie:** Opowieść = `content/<kurs>/stories/<id>.json` (zdania w języku nauki + tłumaczenia + słowniczek
> każdego słowa) i wpis w `"stories"` w `course.json`. `node tools/tts.js check` (każde słowo ma tłumaczenie),
> `node tools/tts.js stories` (nagrania zdań: normalne i wolne, oraz słów — francuski i hiszpański lokalnym generatorem
> Piper; AAC do `media/<język>/tts/`), restart backendu. Brak nagrania → głos przeglądarki.

Opowieści służą dwóm trybom (kafelki na Nauce):

- **Opowieści** — czytanie ze słuchaniem: zdania z ▶, dotknięcie słowa = dymek z tłumaczeniem + nagranie słowa,
  „Ukończ” zapisuje opowieść jako przesłuchaną (postęp lekcji: `lessonId` = ID opowieści; widać na Postępie).
- **Słuchanie** — zdania opowieści w losowej kolejności: nagranie gra po wejściu, użytkownik układa zdanie
  z kafelków (słowa zdania + 3 słowa z innych zdań); „Odtwórz” i „Wolniej” (nagranie wolne). Na końcu „Jeszcze raz” i „Następna lekcja” (kolejna opowieść). Wynik zapisuje się
  pod `lessonId` = `<id>#sluchanie`.

## Format opowieści

```json
{
    "id": "en_story_1",
    "title": "Poranek Toma",
    "lang": "en",
    "level": "A1",
    "sentences": [
        { "text": "Tom wakes up at seven o'clock.", "translation": "Tom budzi się o siódmej.",
          "audio": "en/tts/0bba96805d4f.m4a", "audioSlow": "en/tts/890ef388a4b6.m4a" }
    ],
    "glossary": {
        "wakes": { "t": "budzi (wake up – budzić się)", "audio": "en/tts/....m4a" }
    }
}
```

- `id` = nazwa pliku = wpis w `course.json`: `"stories": [{"id": "en_story_1", "title": "Poranek Toma", "file": "stories/en_story_1.json"}]`.
- **Klucz słowniczka** = słowo małymi literami bez interpunkcji na brzegach (`"Good` → `good`, `o'clock` zostaje,
  `’` → `'`). Regułę mają `tools/tts.js` (`wordKey`) i frontend (`components/story/words.js`) — zmieniaj obie naraz.
- Tłumaczenie słowa piszemy **w kontekście zdania**, z podpowiedzią dla zwrotów („wake up – budzić się”).
- `level` (wymagany, A1…C2) — poziom jak przy kolektorach słów; lista opowieści jest sortowana po poziomie
  (w poziomie — kolejność z `course.json`), poziom widać przy tytule.
- `audio`/`audioSlow` wpisuje narzędzie — nie edytuj ich ręcznie.
- Stan: [tracker.md](../tracker.md). Nowe opowieści pisze automat z puli słów poziomu: [zlecenia.md](zlecenia.md#e-opowieści-z-puli-słów-automat).

## Nagrania (`tools/tts.js`)

```bash
cd learning-app
node tools/tts.js voices            # głosy Piper i Windows
node tools/tts.js check [kurs]      # brakujące słowa w słowniczku = błąd, nieużyte = uwaga
node tools/tts.js stories [kurs]    # nowe nagrania (istniejące pliki są używane ponownie); --force nagrywa od nowa
```

- Generator na język (`PIPER_VOICES` w `tools/tts.js`):
  - **Piper** — lokalne głosy neuronowe, bez internetu i kont: angielski `en_GB-cori-high` (domena publiczna), francuski `fr_FR-siwis-medium` (dane SIWIS, CC BY 4.0),
    hiszpański `es_ES-davefx-medium` (CC0). Wymaga `pip install piper-tts` i modeli w `data/piper/`
    (poza gitem): `python -m piper.download_voices --download-dir ../data/piper en_GB-cori-high fr_FR-siwis-medium es_ES-davefx-medium`.
    Synteza partiami w `tools/tts_piper.py` (model ładowany raz).
  - **Windows** (PowerShell + System.Speech, `tools/tts.ps1`) — tylko języki bez głosu Piper (dziś żaden).
    Głos po kulturze języka (`en-…`); dodasz go w Ustawienia → Czas i język → Mowa.
  - `node tools/tts.js voices` pokazuje oba rodzaje. Wymagany `ffmpeg` w PATH.
- Zdanie nagrywane jest dwa razy: tempo normalne (`audio`) i wolne (`audioSlow`: Windows Rate −4, Piper
  length_scale 1,5), słowa — raz.
- **Krótkie hasła po angielsku** (tekst bez znaku końca zdania: słowa, karty) mają osobne ustawienia `PIPER_SHORT`: głos
  `cori` losowo skracał głoski i połykał początki („she” brzmiało jak „he”), więc długość głosek jest stała, tempo o 10% wolniejsze,
  a na końcu dochodzi kropka. Zmiana ustawień = nowy `tag`, bo przeglądarki trzymają nagrania przez rok pod starą nazwą.
- Plik: `media/<język>/tts/<sha1(głos|tempo|tekst)>.m4a` (AAC 48 kbps mono; głos Piper = `piper:<model>`) — ten sam tekst = ten sam plik,
  więc powtórne uruchomienie nagrywa tylko nowe teksty. `media/` jest poza gitem.
- Bez nagrania (brak głosu, brak pliku) frontend czyta tekst **syntezą mowy przeglądarki** (`utils/speech.js`).

## Nowa opowieść

1. Plik `content/<kurs>/stories/<id>.json` (z `level`, bez `audio`) + wpis w `"stories"` w `course.json`.
2. `node tools/tts.js check <kurs>` — uzupełnij słowniczek, aż będzie „OK - brak bledow”.
3. `node tools/tts.js stories <kurs>`, `node tools/course.js tracker`, restart backendu (lista opowieści czytana przy starcie).

## Własne nagrania kart kursu (`cards`)

```bash
node tools/tts.js cards english      # tył każdej karty kursu (język nauki)
```

- Karty kursu jak w backendzie (`tools/course.js`): kategorie słownictwa i talie z plików; tekst bez dopisków
  w nawiasach, „a / b” czytane jako „a, b”. Tył — w języku nauki; przód — gdy nie jest po polsku (np. hiszpański
  w `fr_es`) — w `"fronts"`.
- Wynik: `media/<język>/tts/*.m4a` (serwowane), kopie w `data/<kurs>/tts/` + `index.json` (karta → tekst, plik),
  mapa karta → nagranie w `content/<kurs>/audio.json` (w gicie). Restart backendu.
- To jedyne źródło dźwięku kart (zestawy słownictwa nie mają nagrań). Karta bez nagrania — głos przeglądarki.

## Serwowanie (`/media`)

- Karta ma `audioFront`/`audioBack`, np. `/media/fr/tts/317284f22b14.m4a` (prefiks `app.media-base-url`,
  zmienna `MEDIA_BASE_URL`; przy większej skali wystarczy przenieść `media/` do CDN).
- Serwuje **nginx** (`infra/nginx/media.conf`): `sendfile`, `open_file_cache`, cache przeglądarki na rok
  (nazwa = hash treści). Dev: kontener `media`, Vite przekazuje `/media`; prod: ten sam blok w `nginx.conf`.
- Dostęp po zalogowaniu (`auth_request` → `/api/auth/media`) i **tylko do `/<język>/tts/`** — inne pliki w `media/`
  nie są serwowane nikomu.
- Dziś: wszystkie kursy językowe — tył: Piper (EN `en_GB-cori-high`, FR `fr_FR-siwis-medium`, ES `es_ES-davefx-medium`); przody ES/FR w `fr_es`,
  `es_fr`, `en_es`, `en_fr` (Piper). Opowieści, zdania lekcji i słowa kafelków też. Nowy głos: tylko z licencją pozwalającą na użytek komercyjny (MODEL_CARD na huggingface.co/rhasspy/piper-voices) i wpis w `SourcesPage.jsx`.
