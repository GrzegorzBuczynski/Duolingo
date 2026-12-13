# Zlecenia treści przez `delegate` (opowieści, lekcje, słownictwo)

> **W skrócie:** Treść w dużych ilościach (opowieści, lekcje zdaniowe, wiersze słownictwa) generuje tani model przez
> narzędzie MCP `delegate`, w partiach według poniższych specyfikacji. Każdy wynik sprawdza agent: zapis plików,
> `node tools/tts.js check`, `node tools/course.js check`, przegląd językowy (gramatyka, tłumaczenia, poziom).
> Nagrania (`tts.js`) i commit — dopiero po weryfikacji. Stan i braki: [tracker.md](../tracker.md).

## Zasady

- Jedno zlecenie = jedna partia o jednym formacie (np. 3 opowieści A1 jednego kursu). Mniejsze partie = lepsza jakość.
- W `files` zawsze **wzór formatu** (istniejący plik tego samego typu) i właściwa dokumentacja — nie wklejaj ich do `task`.
- W `task`: kurs, język nauki (`lang`) i język tłumaczeń (`sourceLang`), poziom, liczba, ID plików, zakres słownictwa,
  reguły z tego dokumentu, „odpowiedz wyłącznie blokami ```json, jeden plik na blok, w pierwszej linii bloku ścieżka”.
- Nigdy nie wysyłaj kluczy ani plików `.env`; treść kursów jest w gicie, więc można ją wysyłać.
- Wynik zawsze czyta agent przed zapisem. Odrzucaj zamiast poprawiać masowo: lepiej ponowić partię z dopiskiem, co było źle.
- Duże wyniki: `output_path: "tmp/zlecenia/<nazwa>.json"` — `delegate` zapisuje wynik do pliku (tylko wewnątrz
  repozytorium; `tmp/` jest poza gitem) i zwraca samo podsumowanie, więc wynik nie przechodzi przez rozmowę.
  Agent sprawdza go automatycznie (import, `check`) i czyta próbki, potem importuje narzędziem.

## A. Nowe opowieści (język nauki = `lang`, tłumaczenia w `sourceLang`)

Format i reguły: [opowiesci.md](opowiesci.md#format-opowieści). Wzór: `content/fr_pl/stories/fr_story_6.json`.

- A1: 6–8 zdań, czas teraźniejszy, słownictwo z kolektora Podstawy; A2: 8–10 zdań, także przeszły i przyszły
  (np. passé composé / imparfait / futur proche, pretérito perfecto/indefinido, past simple / going to).
- `translation` — naturalne zdanie w `sourceLang`; `glossary` — **każde** słowo zdania (klucz = słowo małymi literami
  bez interpunkcji na brzegach, `’` → `'`), tłumaczenie w kontekście + podpowiedź dla zwrotów („wake up – budzić się”).
- Imiona i miasta w słowniczku z dopiskiem „(imię)”, „(miasto)”. Tematy różne od istniejących opowieści kursu.
- Po zapisie: wpis w `"stories"` w `course.json`, `node tools/tts.js check <kurs>` (0 braków), przegląd językowy.

## B. Opowieści dla innej pary języków (ten sam `lang`, inny `sourceLang`)

Np. opowieści `fr_pl` dla kursu `fr_es`: tekst zdań bez zmian, **tłumaczone są tylko** `translation` i `glossary[*].t`
(z polskiego na `sourceLang` kursu docelowego). Wzór = plik źródłowy. Pola `audio`/`audioSlow` zostają (te same nagrania).
Narzędzie: `node tools/stories_translate.js export <źródło> <plik> [od] [do]` → zlecenie po 5 opowieści →
`... import <źródło> <kurs> <plik>` (nic nie zapisuje, gdy brakuje hasła albo tekst różni się od źródła).

## C. Wiersze słownictwa (uzupełnianie poziomów A1–B2)

- Wejście: lista haseł EN z CEFR-J (poziom, część mowy) spoza zestawu (`tools/levels.js` + filtr), partie po ok. 100.
- Wyjście: wiersze tabeli `|PL|EN|ES|FR|POZIOM|KATEGORIA` (puste ID — nada je `vocab.js build`), rzeczowniki
  hiszpańskie i francuskie z rodzajnikiem (`el/la`, `le/la/l'`), czasowniki w bezokoliczniku, EN jak na liście CEFR-J,
  kategoria z istniejących 50 (`#NN`) albo propozycja nowej.
- Narzędzie: `node tools/vocab_batch.js export <zestaw> <poziom> <katalog> [rozmiar]` (brakujące hasła w plikach po 125,
  najpierw z list podstawowych) → zlecenie (`files`: hasła, lista kategorii, wzór wierszy) → korekta językowa →
  `... import <zestaw> <pliki>` (raport) → `--write`. Wiersz `-|hasło` = wykonawca pominął (forma gramatyczna, skrót).
- Po zapisie: `vocab.js build`, `levels.js check`, `course.js check`, przegląd tłumaczeń. Porównaj karty kursów przed
  i po (żadna istniejąca karta nie może zniknąć).

## D. Lekcje zdaniowe ścieżki (uzupełnienie lekcji generowanych z kart)

- Zleca się **tylko zdania**, jedna tabela dla wszystkich kursów: wiersz tematu, pod nim 8 wierszy `PL|EN|ES|FR` (to samo
  znaczenie w każdym języku, bez wariantów, znak końca zdania); słownictwo i gramatyka poziomu. Drugie zlecenie: korekta
  językowa (wypisz tylko poprawione wiersze). Sprawdzamy próbkę + `check`.
- `node tools/sentences.js import <poziom> <plik>` → `content/sentences/<poziom>.json`; `node tools/tts.js sentences`
  i `node tools/tts.js words` (nagrania zdań i pojedynczych słów kafelków, EN/ES/FR); `node tools/sentences.js check`. Pytania składa backend (`content/SentenceLessons.java`), lekcje
  trafiają na ścieżkę każdego kursu równo między lekcje słów poziomu. ID lekcji (`a1-01`) są stałe — nowe dopisujemy na końcu.

## Kolejność (zadanie 13 w ToDo)

1. Opowieści (A): `es_pl` +8 (3×A1, 5×A2), `english` +8 → po 10 na kurs. **Zrobione 2026-12-13** (narzędzie importu: `node tools/stories_import.js <kurs> <plik>` — format zwarty).
2. Opowieści (B): `fr_es` ← `fr_pl`, `es_fr` ← `es_pl`, `en_es` i `en_fr` ← `english`. **Zrobione 2026-12-13** (po 10 na kurs).
3. Słownictwo (C): **A1–B2 zrobione 2026-12-13** (całe listy CEFR-J: +5564 pojęcia; nadwyżka B1 → B1.1, B2 → B2.1, B2.2 — przydziela `vocab_batch.js import`). C1/C2 odłożone. Duże paczki sprawdzamy próbkami + kontrolami automatycznymi.
4. Lekcje zdaniowe (D): **zrobione 2026-12-13** — po 10 lekcji na A1, A2, B1, B2 (320 zdań), w każdym kursie językowym.
5. Nagrania: `node tools/tts.js cards <kurs>` dla każdego kursu i `node tools/tts.js stories` — po skompletowaniu A1–B2. **Zrobione 2026-12-13** (też zdania lekcji: `tts.js sentences`).
6. Opowieści B1 i B2: **zrobione 2026-12-13** — po 5 na poziom, razem 20 w każdym kursie językowym.
