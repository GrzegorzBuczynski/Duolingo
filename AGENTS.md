# AGENTS.md — start pracy w repo MojeLingo

Ten plik jest celowo krótki (poziom 0). Szczegóły czytaj tylko, gdy zadanie ich wymaga:
**spis dokumentacji i „czytaj, gdy…” → [`docs/README.md`](docs/README.md)**.

## Projekt w 5 liniach

- Aplikacja do nauki języków: ścieżka lekcji, **fiszki** (Leitner: 4 kontenery, przebiegi), **pary**, wpisywanie, audio.
- Słownictwo jako pojęcia w wielu językach; kurs = para języków (np. francuski z hiszpańskiego).
- React 18 + Vite (frontend) · Spring Boot 3.5 / Java 21 (backend) · PostgreSQL 15 · nginx (prod, audio).
- Wszystko w Dockerze **pod WSL**, kod na `/mnt/d`; tryb dev na http://localhost:5173.
- Logowanie (sesja httpOnly, CSRF); właściciel ma konto z rolą `OWNER` (dawne `demo`); plan: 1000+ użytkowników.

## Stan (2026-12-14)

Gotowe i w gicie (gałąź `refactor/frontend-backend-split`): fiszki/pary/wpisywanie z kontenerami, kolektory
z poziomami (Podstawy A1, Rozszerzenie A2, Więcej słów B1, B1.1, B2, B2.1, B2.2; ok. 6900 pojęć), **ścieżki z etapami A1…C2** generowane z kolektorów
(`content/LevelPath.java`), lekcje zdaniowe (`content/sentences`, po 10 na A1–B2), opowieści z poziomem (po 363 w każdym kursie językowym) i Słuchanie, konta i logowanie (V7),
ustawienia na koncie (V8), uwagi i zgłoszenia błędów z limitami i narzędziem napraw (V11, V12; `tools/reports.js`), tryb **Czasowniki** (odmiana w czasach, `content/verbs`,
`tools/verbs.js`; na RPi od 2026-12-14; 1016 czasowników A1–B2 z kompletem przykładów i nagrań; 58 bez potwierdzonej polskiej odmiany pominięto), reset postępu kursu, PWA, produkcja w Dockerze (RPi/VPS, `docs/wdrozenie.md`),
własne nagrania wszystkich kursów (EN/FR/ES — Piper; `tools/tts.js`).
Lista zadań właściciela: `ToDo` (katalog główny, poza gitem); braki treści do zlecenia: [`docs/tracker.md`](docs/tracker.md).

## Twarde zasady (złamanie = zepsute dane albo „nie działa”)

1. **Po zmianie frontendu zrestartuj kontener** — `/mnt/d` nie przekazuje zdarzeń plików do Vite:
   `docker compose -f learning-app/infra/docker-compose.dev.yml restart frontend`.
   Sprawdź, co serwuje: `curl -s localhost:5173/src/<plik> | grep <nowy fragment>`.
2. Po zmianie backendu lub treści: `... restart backend` (~20 s; treść czytana przy starcie).
3. **Schemat bazy tylko przez Flyway** (nowa migracja `V<n>__opis.sql`; wykonanych nie edytuj).
4. **ID kart, pojęć i talii są nietykalne** — postęp kluczuje się po nich ([zasady-kodu.md](docs/zasady-kodu.md#identyfikatory-postęp-użytkowników-się-po-nich-kluczuje)).
5. **Baza = dane właściciela:** testy na osobnym koncie testowym i kursie, którego właściciel nie używa (np. `fr_es`),
   kasowanie tylko po dokładnym `course_id` / `deck_id` / nazwie konta, przed migracją dump. Nigdy nie przejmuj
   konta demo ani nie loguj się na konto właściciela ([uruchamianie.md](docs/uruchamianie.md#logowanie-w-testach)).
6. Użytkownik w backendzie tylko z `CurrentUser.require()`; strony frontu tylko przez `AppShell`,
   pierwsza linia = tytuł + „← Wróć” po prawej; wybór kursu tylko na Nauce i Ścieżce.
7. Treść: po zmianie talii `node tools/decks.js check`, po zmianie słownictwa
   `node tools/vocab.js build <zestaw> && node tools/vocab.js check`, zawsze na koniec `node tools/course.js check`
   (z `learning-app/`). W kursie słowo jest raz; duplikaty scala się z przeniesieniem postępu
   ([datasety.md](docs/narzedzia/datasety.md)).
8. Docker z Git Bash: `MSYS_NO_PATHCONV=1 wsl -e docker ...`; port 8080 tylko w WSL (z Windows: `:5173/api`).
9. Commit tylko na prośbę właściciela.
10. Każde nowe ustalenie właściciela dopisz od razu do [docs/wymagania.md](docs/wymagania.md).

## Gdzie szukać (czytaj tylko potrzebne)

| Zadanie | Dokument |
|---|---|
| **wymagania i ustalenia właściciela** | [docs/wymagania.md](docs/wymagania.md) |
| uruchomienie, restart, kopia bazy, „coś nie działa”, testy | [docs/uruchamianie.md](docs/uruchamianie.md) |
| produkcja: Raspberry Pi 5, VPS, HTTPS, usługa systemd | [docs/wdrozenie.md](docs/wdrozenie.md) |
| zmiana struktury frontendu/backendu, konwencje | [docs/zasady-kodu.md](docs/zasady-kodu.md) |
| ekrany, nawigacja, zachowanie UI, ustawienia | [docs/interfejs.md](docs/interfejs.md) |
| logika fiszek/par (kontenery, przebiegi), API fiszek | [docs/fiszki.md](docs/fiszki.md) |
| architektura, API ogólne, decyzje, plan | [docs/projekt.md](docs/projekt.md) |
| słownictwo, tłumaczenia, nowa para języków | [docs/narzedzia/slownictwo.md](docs/narzedzia/slownictwo.md) |
| talie z plików JSON (angielski) | [docs/narzedzia/talie.md](docs/narzedzia/talie.md) |
| **tworzenie/rozszerzanie datasetów, kolektory, duplikaty** | [docs/narzedzia/datasety.md](docs/narzedzia/datasety.md) |
| czasowniki: odmiana, przykłady, przycisk „Odmiana” | [docs/narzedzia/czasowniki.md](docs/narzedzia/czasowniki.md) |
| zgłoszenia błędów: limity, naprawa | [docs/narzedzia/zgloszenia.md](docs/narzedzia/zgloszenia.md) |
| nagrania (generator mowy `tts.js`: karty, opowieści), serwowanie `/media`, Słuchanie | [docs/narzedzia/opowiesci.md](docs/narzedzia/opowiesci.md) |
