# Tworzenie datasetów do nauki (instrukcja dla agentów)

> **W skrócie:** Słowo = **pojęcie** (tabela `tools/vocab/<zestaw>.txt`) albo karta w talii z pliku. W kursie każde słowo
> jest **dokładnie raz**, w jednej **podgrupie** (talii). **Kolektory** (`content/collectors/*.json`) to manifesty
> wskazujące podgrupy, umownie ok. 1000 kart (kontrola: 1300), domyślnie przypięte. Bramka: `node tools/course.js check` (+ `vocab.js check`,
> `decks.js check`). Duplikatów nie kasuj ręcznie — scalaj z mapą `stareId=noweId` i SQL-em przenoszącym postęp.

Szczegóły formatów: [slownictwo.md](slownictwo.md) (tabela pojęć), [talie.md](talie.md) (talie z plików),
[opowiesci.md](opowiesci.md) (nagrania). Ten dokument mówi, **jak** układać dane i **czego pilnować**.

## Model treści

```
pojęcie (PL|EN|ES|FR + nagrania)      ← tools/vocab/<zestaw>.txt  (wspólne dla wszystkich kursów)
  └─ karta w kursie (para języków)     ← kurs bierze pojęcia z tekstem w obu swoich językach
       └─ podgrupa = talia              ← kategoria zestawu ("slownictwo_1/49" → <kurs>-slownictwo_1-49)
                                          albo talia z pliku (content/<kurs>/decks/..., np. english-wiecej-01)
            └─ kolektor                 ← content/collectors/<nazwa>.json: lista podgrup → talia <kurs>-<nazwa>
```

- **Postęp** (kontenery) jest zapisany per (użytkownik, kurs, karta): karta nauczona w kolektorze jest nauczona
  także w swojej podgrupie. Dlatego duplikat = to samo słowo uczone dwa razy, z dwoma niezależnymi stanami.
- **Kolektor** nie ma własnych kart. Bierze karty podgrup w kolejności z manifestu, a ta kolejność decyduje,
  które słowa wchodzą jako nowe. Podgrupy, których kurs nie ma, są pomijane, więc jeden manifest służy wielu kursom.
- Dziś: `podstawy` (30 kategorii codziennych, ~920 kart) i `rozszerzenie` (20 pozostałych, ~390) w kursach
  `english`, `es_pl`, `fr_pl`, `fr_es`, `es_fr`, a w angielskim także `wiecej` — „Więcej słów” (545): angielskie
  słowa bez nagrań w 26 podgrupach tematycznych `english/decks/wiecej/wiecej_NN.json` („Zwierzęta (więcej)”…),
  powstałych z dawnej talii `deck_1` (karty zachowały ID `d1_…`).

## Twarde zasady

1. **Jedno słowo = jedna karta w kursie** (duplikaty liczy się zawsze w obrębie jednego kursu, czyli pary języków).
   **Duplikat = identyczna cała karta** (ten sam przód i ten sam tył w całości), a nie jedno wspólne słowo
   (decyzja właściciela 2026-12-13): „półka, regał” i „półka (na książki)” to dwie karty. Pomijane są tylko wielkość
   liter, końcowa interpunkcja i „to ” przed angielskim bezokolicznikiem. Identyczne karty z różnych pojęć kurs
   pomija sam i zostawia **starsze pojęcie** (karty z plików przed słownictwem, ID `s1e…`/`s1f…` przed `s1n…`),
   żeby nikt nie stracił postępu. `course.js check` zgłasza błąd przy tym samym ID albo tej samej parze przód|tył.
   Komunikat pokazuje kolektor każdej karty («Podstawy»), więc widać duplikaty między kolektorami.
   Ten sam tył przy innym przodzie (synonimy i homonimy: „święto”/„impreza” → „la fiesta”, „pociąg”/„trenować”
   → „train”) to tylko uwaga (`--all`).
2. **ID kart są nietykalne** (ID pojęcia = pierwsze nagranie, `s1e0001`; ID karty z pliku = `d1_0001`, nowe
   w `wiecej_01.json` → `w01_0001`). Kartę z pliku wolno przenieść do innego pliku kursu razem z jej ID.
   Nie zmieniaj numerów nagrań w wierszach i nie nadawaj ID ręcznie — robią to `vocab.js build` i `decks.js add`.
3. **Kolektor umownie ok. 1000 kart** (`COLLECTOR_MAX` = 1300 w `course.js`), a podgrupa należy do co najwyżej jednego kolektora w kursie. Podgrupa poza
   kolektorami to uwaga (dopisz ją do manifestu albo świadomie zostaw).
4. **Usuwanie duplikatu = scalenie:** karta, która znika, dostaje wpis `stareId=noweId` w `tools/scalenia/`,
   a postęp przenosi SQL (`UPDATE flashcard_state ... card_id`). Bez tego użytkownik traci postęp tej karty.
5. Przed SQL-em na bazie: dump ([uruchamianie.md](../uruchamianie.md#kopie-bazy)). Po zmianie treści: restart backendu.

## Narzędzia

Uruchamiane z `learning-app/`.

| Narzędzie | Do czego |
|---|---|
| `node tools/vocab.js build <zestaw>` / `check` | tabela pojęć → `content/vocab/<zestaw>.json`; pilnuje nagrań (każde użyte raz) i ID |
| `node tools/decks.js add|remove|check|fix` | talie z plików JSON (słowa jednego kursu, bez nagrań); `add` odmawia, gdy słowo już jest w kursie (także w słownictwie) |
| `node tools/course.js check [kurs] [--all]` | **bramka**: duplikaty między podgrupami kursu, kolektory, limit 1000 |
| `node tools/course.js decks <kurs>` | kolektory → podgrupy → liczby kart, podgrupy poza kolektorami |
| `node tools/course.js dedupe <kurs> <talia> [--map plik] [--sql plik] [--write]` | usuwa z talii z pliku karty, które są już w innej podgrupie; zapisuje mapę scaleń i SQL postępu |
| `node tools/sentences.js import \| check` | zdania lekcji ścieżki, wspólne dla kursów ([zlecenia.md](zlecenia.md), D) |
| `node tools/tts.js cards <kurs>` | nagrania kart po dodaniu słów (patrz [opowiesci.md](opowiesci.md)) |

## Przepisy

### Nowe słowa w istniejącym zestawie

1. Sprawdź, czy słowa nie ma: `grep -in "^słowo|" tools/vocab/<zestaw>.txt` (także odmiany: „marchew”/„marchewka”).
2. Dopisz wiersz pod właściwą kategorią (`PL|EN|ES|FR`). Bez nagrania tekst w ES/FR to `+tekst`, ale pojęcie musi
   mieć co najmniej jedno nagranie (ID pochodzi od nagrania). Słowa bez nagrań idą do talii z pliku.
3. `node tools/vocab.js build <zestaw> && node tools/vocab.js check && node tools/course.js check`, restart backendu.

### Nowa podgrupa (kategoria) i kolektor

1. Kategoria: wiersz `#NN|PL|EN|ES|FR` w tabeli (nowy numer, istniejących nie zmieniaj).
2. Dopisz `"<zestaw>/NN"` do `parts` właściwego manifestu w `content/collectors/` (miejsce na liście = kiedy
   wejdą nowe słowa). Nowy kolektor: plik `{"title": "...", "level": "B1", "parts": [...]}` (`level` = poziom słów A1…C2, widoczny przy nazwie; dziś Podstawy A1, Rozszerzenie A2, Więcej słów B1, B2). Kolektor z poziomem bierze z każdej kategorii zestawu (`"slownictwo_1/NN"`) tylko słowa swojego poziomu; talie z plików — w całości + nazwa w `"collectors"` w `course.json`
   kursów, które mają go mieć.
3. `node tools/course.js decks <kurs>` (podgląd) → `check` (limit, każda podgrupa w jednym kolektorze).

### Talia z pliku (słowa tylko dla jednego kursu)

1. `node tools/decks.js add <talia> "<przód>" "<tył>"` (nadaje ID, odmawia przy duplikacie w kursie).
2. `node tools/course.js dedupe <kurs> <talia>`: raport kart, które są już w słownictwie kursu. Pewne dopasowania
   (ten sam tył i zgodny przód) są automatyczne. Pozycje „do przeglądu” oceń: prawdziwe duplikaty dopisz do mapy
   (`tools/scalenia/<kurs>-<talia>-recznie.txt`, linie `d1_0058=s1e0760  # marchew / marchewka`).
3. `... dedupe <kurs> <talia> --map <mapa> --write --sql ../data/backups/postep-<talia>.sql`.
4. Dump bazy → `docker exec -i infra-db-1 psql -v ON_ERROR_STOP=1 -U admin -d app < <plik.sql>` → restart backendu.

### Scalanie duplikatów w tabeli pojęć

Duplikat w tabeli powstaje zwykle wtedy, gdy to samo słowo jest nagrane w zestawach ES i FR w różnych kategoriach,
więc wychodzą dwa pojęcia: jedno z nagraniem ES, drugie z FR.

- **Uzupełniające się** (jedno ma nagranie ES, drugie FR): zostaw wiersz z nagraniem ES (jego ID zostaje),
  wpisz do niego numer FR z drugiego wiersza, drugi wiersz usuń. Nagranie z innej kategorii jest dozwolone.
- **Dwa nagrania tego samego słowa w jednym języku:** zostaw jeden wiersz, a zbędne numery oznacz na końcu tabeli
  jako nieużyte: `!es 348 968`, `!fr 200`.
- **Różne znaczenia** (EN „low”/„short”, a ES w obu „bajo”): nie scalaj, tylko doprecyzuj PL:
  „niski (o rzeczy)” / „niski (o człowieku)”.
- Mapę usuniętych ID dopisz do `tools/scalenia/<zestaw>.txt` i przenieś postęp SQL-em (wzór w
  `data/backups/postep-scalenia-slownictwo_1.sql`: `UPDATE ... WHERE card_id = '<stare>' AND NOT EXISTS (...)`).

Różne pojęcia, które w danej parze języków dają tę samą kartę albo bardzo podobną („czas” i „pogoda” →
`el tiempo|le temps` w `fr_es`), nie wymagają zmian w tabeli: backend i `course.js` biorą w danym kursie starsze pojęcie,
kolejne pomijają. Jeśli pominięta karta miała postęp, przenieś go SQL-em na tę, która została.

## Bramka przed oddaniem

```bash
cd learning-app
node tools/vocab.js check && node tools/decks.js check && node tools/course.js check
docker compose -f infra/docker-compose.dev.yml restart backend   # w WSL
```

`course.js check` musi kończyć się „OK - brak bledow”. Uwagi (synonimy, podgrupy poza kolektorami) są dopuszczalne,
ale wspomnij o nich w podsumowaniu.
