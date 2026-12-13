# Zestawy słownictwa i pary języków (`tools/vocab.js`)

> **W skrócie:** Źródło: tabela `tools/vocab/<zestaw>.txt` (`PL|EN|ES|FR`, numer nagrania / `+tekst` / `-`).
> `node tools/vocab.js build <zestaw> && node tools/vocab.js check`, restart backendu.
> Nowa para języków = `content/<id>/course.json` + wpis w `index.json`. Numerów nagrań nie przenoś.

## Idea: pojęcia zamiast par słów

Zestaw słownictwa to lista **pojęć** — każde ma tekst w kilku językach (dziś `pl`, `en`, `es`, `fr`)
i opcjonalnie nagrania. Kurs to tylko **para języków** nad zestawem:

| Kurs (`content/<id>/course.json`) | Przód karty (`sourceLang`) | Tył karty (`lang`) | Audio |
|---|---|---|---|
| `es_pl` Hiszpański | polski | hiszpański | tył: własne (Piper) |
| `fr_pl` Francuski | polski | francuski | tył: własne (Piper) |
| `fr_es` Francuski z hiszpańskiego | hiszpański | francuski | przód i tył: własne (Piper) |
| `es_fr` Hiszpański z francuskiego | francuski | hiszpański | przód i tył: własne (Piper) |
| `english` Angielski (+ lekcje i talie z plików) | polski | angielski | tył: własne (Windows Zira) |
| `en_es` Angielski z hiszpańskiego | hiszpański | angielski | przód: Piper, tył: Windows Zira |
| `en_fr` Angielski z francuskiego | francuski | angielski | przód: Piper, tył: Windows Zira |

Własne nagrania (`content/<kurs>/audio.json`, `tools/tts.js cards`) zastępują nagrania zestawu (FISZKI.pl, licencja tylko
dla właściciela) — [opowiesci.md](opowiesci.md#własne-nagrania-kart-kursu-cards).

Backend przy starcie robi z zestawu jedną talię na kategorię (np. „Charakter”, „Czas”) i bierze do niej
pojęcia, które mają tekst w obu językach pary (pojęcie dające kartę, która już była w kursie, jest pomijane).
Kategorie składają się na **kolektory** „Podstawy” i „Rozszerzenie” (`content/collectors/`, wpis `"collectors"`
w `course.json`) — [datasety.md](datasety.md). Nowa para = nowy plik `course.json` na kilka linii,
bez zmian w danych i kodzie.

## Pliki

| Plik | Rola |
|---|---|
| `learning-app/tools/vocab/<zestaw>.txt` | **źródło prawdy**: tabela pojęć (edytujesz ją ręcznie) |
| `learning-app/media/<język>/<zestaw>/index.json` | manifesty nagrań z `audio.js build` |
| `backend/.../content/vocab/<zestaw>.json` | **wynik** `vocab.js build` (w gicie, czyta go backend) |

## Format tabeli pojęć

```
#01|Charakter|character|el carácter|le caractère          ← kategoria: #NN|PL|EN|ES|FR
charakter|character|1|14                                  ← pojęcie:   PL|EN|ES|FR
zły|bad|3|+mauvais
złośliwy, niegodziwy|mean, wicked|+malvado|2
internet|internet|310=Internet|+Internet
czy (w pytaniu)|question particle|-|404
```

Kolumny ES i FR:

| Zapis | Znaczenie |
|---|---|
| `14` | nagranie nr 14 z zestawu w tym języku — tekst i audio z manifestu |
| `310=Internet` | nagranie nr 310, ale z poprawionym tekstem (np. literówka w nazwie pliku) |
| `+mauvais` | słowo wygenerowane — tekst bez nagrania |
| `-` | brak odpowiednika w tym języku (pojęcie nie trafi do kursów z tym językiem) |

Zasady (pilnuje ich `build`):
- każde nagranie z manifestu użyte **dokładnie raz** (scalone pojęcie może mieć nagranie z innej kategorii;
  zbędne nagranie tego samego słowa oznacza się na końcu tabeli jako nieużyte: `!es 348 968`),
- każde pojęcie ma co najmniej jedno nagranie — z niego powstaje **ID pojęcia**:
  `s1e0001` (pierwsze nagranie hiszpańskie nr 1) albo `s1f0014` (francuskie nr 14),
- PL i EN są wymagane.

> **ID pojęcia = ID karty**, a postęp użytkowników w bazie kluczuje się po nim.
> Nie zamieniaj numerów nagrań między wierszami ani ich nie usuwaj — wiersz można poprawiać
> (teksty, kolejność wierszy), ale numery muszą zostać przy swoim pojęciu.

Skąd tabela `slownictwo_1`: zestawy ES i FR mają te same 50 kategorii, ale **różne słowa pod tymi samymi
numerami** (`0001 el carácter` vs `0001 bon`), więc pojęcia połączono po znaczeniu. Wynik: 1402 pojęcia
z 2080 nagrań; brakujące odpowiedniki (ok. 360 na język) i wszystkie teksty PL/EN zostały wygenerowane.
2026-12-13 scalono 49 duplikatów (to samo słowo nagrane w różnych kategoriach) → 1353 pojęcia; mapa starych ID
w `tools/scalenia/slownictwo_1.txt`, zasady w [datasety.md](datasety.md#scalanie-duplikatów-w-tabeli-pojęć).

## Komendy

```bash
node tools/vocab.js build slownictwo_1   # tabela + manifesty -> content/vocab/slownictwo_1.json
node tools/vocab.js check                # spójność zbudowanych plików + czy istnieją pliki audio
```

Przykładowy wynik:

```
[slownictwo_1] kategorie: 50 | pojecia: 1353 | nagrania: es 1036, fr 1035 | wygenerowane teksty: es 316, fr 315 | nieuzyte nagrania: 9 | nagrania z innej kategorii: 43
slownictwo_1.json: 1353 pojec | brak plikow audio: 0
OK - brak problemow
```

Przy błędach `build` wypisuje je z numerami linii tabeli i **nie zapisuje** pliku.
Po każdym `build` zrestartuj backend.

## Poprawki tłumaczeń

1. Popraw wiersz w `tools/vocab/slownictwo_1.txt` (np. `łaskawy` → `miły`).
2. `node tools/vocab.js build slownictwo_1 && node tools/vocab.js check`
3. `node tools/course.js check` (czy poprawka nie zrobiła duplikatu w którymś kursie), restart backendu.
   Postęp kart zostaje (ID się nie zmienia).

## Nowa para języków

Np. „Angielski z hiszpańskiego”:

1. `backend/src/main/resources/content/en_es/course.json`:
   ```json
   {
       "id": "en_es",
       "name": "Angielski z hiszpańskiego",
       "icon": "🇬🇧",
       "lang": "en",
       "sourceLang": "es",
       "path": [],
       "decks": [],
       "collectors": ["podstawy", "rozszerzenie"],
       "vocab": ["slownictwo_1"]
   }
   ```
2. Dopisz `"en_es"` do `content/index.json` (kolejność = kolejność na liście kursów).
3. Restart backendu. ID talii powstaną same: `en_es-slownictwo_1-01` …

## Nowy język z nagraniami (np. angielskie audio)

Dziś nagrania obsługują kolumny ES i FR (`AUDIO_LANGS` w `tools/vocab.js`). Żeby dodać nagrania EN:
1. `node tools/audio.js build ../data/angielski_slownictwo_1 --lang en --set slownictwo_1`
   (te same kategorie, własna numeracja),
2. w tabeli kolumna EN przyjmuje wtedy numery (`5`, `5=tekst`) — dopisz `'en'` do `AUDIO_LANGS`;
   zmiana kolejności liter w ID (`s1e…`, `s1f…`) dotyczy tylko nowych pojęć, istniejące ID zostają.

## Nowy zestaw

Plik `tools/vocab/<zestaw>.txt` w tym samym formacie, nagrania z `--set <zestaw>`, prefiks ID
w `SET_PREFIX` w `tools/vocab.js` (np. `slownictwo_2: 's2'`) i `"vocab": ["slownictwo_1", "slownictwo_2"]`
w kursach.
