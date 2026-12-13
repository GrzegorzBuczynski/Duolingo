# AGENTS.md — start pracy w repo MojeLingo

Ten plik jest celowo krótki (poziom 0). Szczegóły czytaj tylko, gdy zadanie ich wymaga:
**spis dokumentacji i „czytaj, gdy…” → [`docs/README.md`](docs/README.md)**.

## Projekt w 5 liniach

- Aplikacja do nauki języków: ścieżka lekcji, **fiszki** (Leitner: 4 kontenery, przebiegi), **pary**, wpisywanie, audio.
- Słownictwo jako pojęcia w wielu językach; kurs = para języków (np. francuski z hiszpańskiego).
- React 18 + Vite (frontend) · Spring Boot 3.5 / Java 21 (backend) · PostgreSQL 15 · nginx (prod, audio).
- Wszystko w Dockerze **pod WSL**, kod na `/mnt/d`; tryb dev na http://localhost:5173.
- Logowanie (sesja httpOnly, CSRF); właściciel ma konto z rolą `OWNER` (dawne `demo`); plan: 1000+ użytkowników.

## Stan (2026-12-13)

Gotowe: etapy 0–2 (Flyway, nowy UI, nowe fiszki, audio AAC, słownictwo ES/FR, pary języków, przypinanie talii,
pary z kontenerami) — commit „upgrade”. Niezacommitowane: **kolektory** (Podstawy/Rozszerzenie, w angielskim też
Więcej słów), postęp wspólny dla kursu (V5), scalone duplikaty (w kursie każde słowo raz), `tools/course.js`,
naprawa par na końcu przebiegu, Wpisywanie z własnymi kontenerami (V6), uproszczony Postęp,
Opowieści (czytanie ze słuchaniem) i Słuchanie (kafelki) z nagraniami TTS. Lista zadań właściciela: `rzeczy do zrobienia`.
Następne do wyboru: tryb Słuchanie albo etap 3 (konta) → [`docs/projekt.md`](docs/projekt.md#5-plan).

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

## Gdzie szukać (czytaj tylko potrzebne)

| Zadanie | Dokument |
|---|---|
| uruchomienie, restart, kopia bazy, „coś nie działa”, testy | [docs/uruchamianie.md](docs/uruchamianie.md) |
| produkcja: Raspberry Pi 5, VPS, HTTPS, usługa systemd | [docs/wdrozenie.md](docs/wdrozenie.md) |
| zmiana struktury frontendu/backendu, konwencje | [docs/zasady-kodu.md](docs/zasady-kodu.md) |
| ekrany, nawigacja, zachowanie UI, ustawienia | [docs/interfejs.md](docs/interfejs.md) |
| logika fiszek/par (kontenery, przebiegi), API fiszek | [docs/fiszki.md](docs/fiszki.md) |
| architektura, API ogólne, decyzje, plan | [docs/projekt.md](docs/projekt.md) |
| audio (konwersja AAC mono, serwowanie) | [docs/narzedzia/audio.md](docs/narzedzia/audio.md) |
| słownictwo, tłumaczenia, nowa para języków | [docs/narzedzia/slownictwo.md](docs/narzedzia/slownictwo.md) |
| talie z plików JSON (angielski) | [docs/narzedzia/talie.md](docs/narzedzia/talie.md) |
| **tworzenie/rozszerzanie datasetów, kolektory, duplikaty** | [docs/narzedzia/datasety.md](docs/narzedzia/datasety.md) |
| opowieści, Słuchanie, nagrania z generatora mowy (`tts.js`) | [docs/narzedzia/opowiesci.md](docs/narzedzia/opowiesci.md) |
