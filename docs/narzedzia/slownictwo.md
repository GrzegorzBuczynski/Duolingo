# Zestawy słownictwa i pary języków (`tools/vocab.js`)

> **W skrócie:** Źródło: tabela `tools/vocab/<zestaw>.txt` (`ID|PL|EN|ES|FR|POZIOM`, `-` = brak odpowiednika,
> poziom A1…C2 z list CEFR-J/Octanove — `tools/levels.js`).
> `node tools/vocab.js build <zestaw> && node tools/vocab.js check`, restart backendu.
> Nowa para języków = `content/<id>/course.json` + wpis w `index.json`. Istniejących ID nie zmieniaj.

## Idea: pojęcia zamiast par słów

Zestaw słownictwa to lista **pojęć** — każde ma tekst w kilku językach (dziś `pl`, `en`, `es`, `fr`)
(nagrania kart robi `tools/tts.js`). Kurs to tylko **para języków** nad zestawem:

| Kurs (`content/<id>/course.json`) | Przód karty (`sourceLang`) | Tył karty (`lang`) | Audio |
|---|---|---|---|
| `es_pl` Hiszpański | polski | hiszpański | tył: własne (Piper) |
| `fr_pl` Francuski | polski | francuski | tył: własne (Piper) |
| `fr_es` Francuski z hiszpańskiego | hiszpański | francuski | przód i tył: własne (Piper) |
| `es_fr` Hiszpański z francuskiego | francuski | hiszpański | przód i tył: własne (Piper) |
| `english` Angielski (+ lekcje i talie z plików) | polski | angielski | tył: Piper |
| `en_es` Angielski z hiszpańskiego | hiszpański | angielski | przód i tył: Piper |
| `en_fr` Angielski z francuskiego | francuski | angielski | przód i tył: Piper |

Nagrania kart: `content/<kurs>/audio.json` z `tools/tts.js cards` — [opowiesci.md](opowiesci.md#własne-nagrania-kart-kursu-cards).

Backend przy starcie robi z zestawu jedną talię na kategorię (np. „Charakter”, „Czas”) i bierze do niej
pojęcia, które mają tekst w obu językach pary (pojęcie dające kartę, która już była w kursie, jest pomijane).
Kategorie składają się na **kolektory** „Podstawy” i „Rozszerzenie” (`content/collectors/`, wpis `"collectors"`
w `course.json`) — [datasety.md](datasety.md). Nowa para = nowy plik `course.json` na kilka linii,
bez zmian w danych i kodzie.

## Pliki

| Plik | Rola |
|---|---|
| `learning-app/tools/vocab/<zestaw>.txt` | **źródło prawdy**: tabela pojęć (edytujesz ją ręcznie) |
| `backend/.../content/vocab/<zestaw>.json` | **wynik** `vocab.js build` (w gicie, czyta go backend) |

## Format tabeli pojęć

```
#01|Charakter|character|el carácter|le caractère|A1           ← kategoria: #NN|PL|EN|ES|FR|POZIOM DOMOWY
s1e0001|charakter|character|el carácter|le caractère|A1       ← pojęcie:   ID|PL|EN|ES|FR|POZIOM
s1f0002|złośliwy, niegodziwy|mean, wicked|malvado|méchant|A1
s1e0404|czy (w pytaniu)|question particle|-|est-ce que|A2
|kot|cat|el gato|le chat|                                      ← nowe pojęcie: puste ID i poziom
```

- EN: czasowniki w bezokoliczniku z „to” (`to be`, `to begin, to start`), modalne bez (`can`).
- ES/FR: tekst albo `-` — brak odpowiednika (pojęcie nie trafi do kursów z tym językiem). PL i EN są wymagane.
- **Puste ID** → `build` nada kolejne wolne (`s1n0001`, `s1n0002`…) i **zapisze je w tabeli**.
- **POZIOM** (A1…C2, wymagany): `node tools/levels.js fill <zestaw>` wpisuje poziom z list CEFR-J (A1–B2) i Octanove
  (C1–C2) po tekście EN; słowa spoza list wypisuje — poziom ustawiasz ręcznie. `node tools/levels.js check <zestaw>`:
  rozkład poziomów, ile ustawionych ręcznie, które różnią się od listy. Listy: `data/zrodla/cefrj/` (poza gitem,
  pobranie opisane na początku `tools/levels.js`). Dziś: A1 1199, A2 1275, B1 1000, B1.1 1106, B2 1000, B2.1 1000, B2.2 337 — całe listy CEFR-J A1–B2 (171 ręcznie). Licencja zestawu: CC BY-SA 4.0 (`tools/vocab/LICENSE.md`). Uzupełnianie z list partiami: `node tools/vocab_batch.js` ([zlecenia.md](zlecenia.md)).
- **Poziom domowy kategorii:** słowa tego poziomu są w talii o ID kategorii (`<kurs>-slownictwo_1-01`), słowa innych
  poziomów — w taliach `…-01-b1` itd. Kolektor z polem `level` bierze z każdej kategorii z `parts` jej talię swojego
  poziomu (Podstawy A1, Rozszerzenie A2, Więcej słów B1, B2). Nadwyżka ponad ok. 1000 słów ma podpoziom i własny kolektor: B1.1, B2.1, B2.2
  (lista poziomów: `tools/level-list.js` = backend `content/dto/Levels.java`; ID talii bez kropki, np. `…-30-b1-1`).
- Linie `//` to komentarze.

> **ID pojęcia = ID karty**, a postęp użytkowników w bazie kluczuje się po nim. Istniejących ID nie zmieniaj
> i nie przenoś między wierszami — wiersz można poprawiać (teksty, kolejność), ale ID zostaje przy pojęciu.
> Stare ID (`s1e…`, `s1f…`) pochodzą z numerów nagrań zestawu, z którego tabela powstała; same nagrania
> zostały usunięte 2026-12-13 (dźwięk kart: `tools/tts.js`).

Skąd tabela `slownictwo_1`: dwa zestawy ES i FR (50 kategorii) połączone po znaczeniu — 1402 pojęcia; brakujące
odpowiedniki (ok. 360 na język) i wszystkie teksty PL/EN zostały wygenerowane.
2026-12-13 scalono 49 duplikatów (to samo słowo nagrane w różnych kategoriach) → 1353 pojęcia; mapa starych ID
w `tools/scalenia/slownictwo_1.txt`, zasady w [datasety.md](datasety.md#scalanie-duplikatów-w-tabeli-pojęć).

## Komendy

```bash
node tools/vocab.js build slownictwo_1   # tabela -> content/vocab/slownictwo_1.json
node tools/vocab.js check                # spójność zbudowanych plików (ID, kategorie, PL/EN)
```

Przykładowy wynik:

```
[slownictwo_1] kategorie: 50 | pojecia: 1353 | pl 1353, en 1353, es 1352, fr 1350 -> backend\src\main\resources\content\vocab\slownictwo_1.json
slownictwo_1.json: 1353 pojec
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

## Nowy zestaw

Plik `tools/vocab/<zestaw>.txt` w tym samym formacie (puste ID), prefiks ID
w `SET_PREFIX` w `tools/vocab.js` (np. `slownictwo_2: 's2'` → `s2n0001`…) i `"vocab": ["slownictwo_1", "slownictwo_2"]`
w kursach.
