# MojeLingo — dokument projektu

> Kontekst, cel i wymagania oraz mapa architektury: co już istnieje, a co jest w planach.
> Instrukcje pracy dla agenta/programisty: patrz `AGENTS.md`. Dokumentacja narzędzia do talii: `learning-app/tools/README.md`.

---

## 1. Cel projektu

**MojeLingo** to uniwersalna aplikacja do nauki, łącząca dwa sprawdzone modele:

1. **Kursy lekcji (styl Duolingo)** — krótkie lekcje z różnorodnymi typami zadań,
   natychmiastową informacją zwrotną, powtórkami błędów w obrębie sesji
   i oceną poprawności z pierwszego podejścia.
2. **Fiszki (system Leitnera)** — powtórki rozłożone na 5 list: nieznanego słowa
   uczymy się częściej, znanego rzadziej; listy 1–4 to nauka, lista 5 = „umiem".

**Uniwersalność** jest wymaganiem nadrzędnym: aplikacja ma służyć do nauki języków
(PL→EN i odwrotnie, kolejne języki) **oraz** dowolnych zestawów terminów
(np. „android → system operacyjny"). Warstwa domenowa operuje więc na
`front`/`back` + metadanych języków, a nie na sztywnym podziale PL/EN.

**Wizja treści:** docelowo talie zasilane automatycznie (np. napisy z filmów → ETL →
kompletowanie par przez API tłumaczeń → ręczny przegląd). Treść ma być oddzielona
od kodu (pliki JSON w repo, kluczowane stabilnymi ID).

## 2. Wymagania

### Funkcjonalne (zrealizowane w SCOPE obecnym)

- Kursy z lekcjami; manifest treści steruje strukturą (kursy → lekcje/talie).
- Typy pytań: wielokrotny wybór, wpisywanie, układanie z bloczków, **dopasowanie par**,
  **słuchanie (TTS przeglądarki)**; tłumaczenia w obu kierunkach; pytania gramatyczne.
- Błędne pytania wracają na koniec kolejki — sesja kończy się, gdy wszystkie są poprawne;
  poprawność liczy się **z pierwszego podejścia**.
- Fiszki: sesje per lista (1–4 limit 50 kart, lista 5 bez limitu), ręczne przełączanie
  list z licznikami, auto-przejście na wyższą listę, swipe/flip/strzałki, oznaczanie
  „umiem" (master) z potwierdzeniem, reset „nie znam" → lista 1.
- Postęp **per użytkownik w PostgreSQL** (lekcje: completed/accuracy; fiszki: box per karta).
- Zapamiętywanie ostatnio wybranego kursu (w bazie, przy koncie użytkownika).
- Ustawienia typów pytań (localStorage, migracja wersjonowana).
- Eksport/import/reset postępu (plik JSON + API).
- Ekran ukończenia lekcji w UI (bez okienek przeglądarki).

### Niefunkcjonalne

- Stack w Dockerze; tryby **dev** (hot-reload) i **prod** (obrazy + nginx).
- Treść oddzielona od kodu (JSON w `resources/content`), kluczowana stabilnymi ID.
- Porządek kodu: maks. 5 funkcji/plik, maks. 25 linii w funkcji; jeden pakiet na domenę.
- Narzędzie jakości treści (`tools/decks.js`) jako bramka przed commitem.

## 3. Architektura — co już jest

### Stack

| Warstwa | Technologia | Dev | Prod |
|---|---|---|---|
| Frontend | React 18 + Vite + react-router + axios | :5173 (HMR) | :80 (nginx) |
| Backend | Spring Boot 3.5.3 (Java 21), spring-web + data-jpa | :8080 (`mvn spring-boot:run`) | :8080 (jar) |
| Baza | PostgreSQL 15 | :5432 | :5432 |
| Uruchomienie | `make dev` (wolumeny) / `make up` (obrazy) | proxy `/api` w Vite | `nginx.conf` proxy `/api` → backend |

### Frontend (`learning-app/frontend/src`)

- **Powłoka:** `components/layout/AppShell.jsx` — JEDYNE miejsce z kontenerem,
  topbarem i przewijalnym `#view`. Wszystkie strony ją reużywają (nie duplikują).
- **Strony:** `Dashboard` (zakładki 📚📖🎯⚙️), `Lesson` (quiz), `Flashcards` (sesja fiszek),
  `Login`/`Profile` (stuby — bez AppShell na razie).
- **Komponenty:** `dashboard/` (TabBar, LessonTree z auto-scroll, CourseList, DifficultyPanel,
  SettingsPanel, DashboardPanels — render warunkowy), `quiz/` (QuizHeader, AnswerArea,
  MultipleChoice, Typing, WordBlocks, MatchingPairs, ListeningTyping, Feedback, quizLogic),
  `flashcards/` (Flashcard — swipe/flip, DeckList).
- **Stan i dane:** `hooks/` (useDashboardData, useQuiz — kolejka powtórek, useDeckSession),
  `api/` (client axios + contentApi/progressApi/userApi/flashcardsApi), `state/settings.js`
  (localStorage z migracją v2).
- **Routing:** `/` dashboard, `/lesson/:courseId/:lessonId`, `/flashcards/:courseId/:deckId`,
  `/login`, `/profile`.

### Backend (`learning-app/backend/src/main/java/com/mojelingo`)

- **`content/`** — treści statyczne: `JsonLoader` (classpath), `ContentService`
  (manifest, findCourse), `LessonService`, `DeckService`, `CourseController`;
  DTO jako rekordy (`CourseDto` z `lessons`/`decks`, `LessonSummary` z ukrytym `file`,
  `DeckDto` z `frontLang/backLang`, `CardDto` = `id/front/back`, `QuestionDto` z
  `type/options/correct/blocks/pairs/word/correct_order`).
- **`user/`** — `User` (username, lastCourseId), `UserRepository`, `UserService`,
  `UserController` (`GET /api/users/me`, `PUT /api/users/me/last-course`),
  `DemoUserInitializer` (konto `demo` na start — docelowo zastąpi auth).
- **`progress/`** — `Progress` (unique user+course+lesson), `ProgressService` (upsert),
  `ProgressController` (`GET/PUT/DELETE /api/progress`).
- **`flashcards/`** — `FlashcardState` (unique user+deck+**cardId**; box 1–5),
  `FlashcardStateRepository`, `BoxPolicy` (promote/reguły list), `FlashcardService`,
  `FlashcardController`; DTO sesji/odpowiedzi/master/stats.

### API (obecny kontrakt)

```
GET   /api/courses                                  → lista kursów (lekcje/talie)
GET   /api/courses/{c}/lessons/{l}                  → pytania lekcji
GET   /api/users/me                                 → {username, lastCourseId}
PUT   /api/users/me/last-course                     → zapis wyboru kursu
GET   /api/progress                                 → postęp lekcji (lista)
PUT   /api/progress                                 → zapis wyniku lekcji (upsert)
DELETE /api/progress                                → reset
GET   /api/flashcards/{c}/{d}/session?box=1..5      → karty listy (1–4: max 50; 5: bez limitu)
POST  /api/flashcards/{c}/{d}/answer                → {cardId, known} → nowy box (upsert)
POST  /api/flashcards/{c}/{d}/master                → {cardId} → lista 5 (umiem)
GET   /api/flashcards/{c}/{d}/stats                 → {total, boxes{1..5}}
```

### Treść (`backend/src/main/resources/content/`)

- `manifest.json` — kursy: `english` (20 lekcji), `programming` (6), `flashcards` (2 talie).
- `en_1..en_20.json`, `js_1..js_6.json` — lekcje (pytania z `type`).
- `deck_1.json` (1006 par, format `id/front/back` + `frontLang/backLang`),
  `deck_2.json` (30 czasowników).
- Kontrola jakości: `node tools/decks.js check` (duplikaty w plikach i między nimi,
  braki ID; kod wyjścia 0/1). Szczegóły: `learning-app/tools/README.md`.

### Infrastruktura i narzędzia

- `docker-compose.dev.yml` (wolumeny, hot-reload) / `docker-compose.yml` (obrazy, nginx).
- `infra/nginx/nginx.conf` — statyka + proxy `/api` + SPA fallback (montowany w compose).
- `Makefile` — `dev`, `up`, `rebuild`, `down`, itd.
- `AGENTS.md` — zasady pracy (cache Vite!, tryby, architektura, narzędzie do talii).

## 4. Co brakuje — roadmapa

### Wysoki priorytet

1. **Auth/JWT** — rejestracja/logowanie, hashowanie haseł, `@AuthenticationPrincipal`
   zamiast użytkownika demo; kontrakt API już na to gotowy (endpointy bez ID usera w ścieżce).
2. **Strony Login/Profile** — stuby; dostaną AppShell i formularze.
3. **Harmonogram SRS z datami** — dziś powtórki są „na żądanie" (każda sesja = wszystkie
   karty listy); docelowo `dueAt` + liczenie kart do powtórki „na dziś".
4. **Migracje bazy (Flyway)** — zamiast `ddl-auto: update` (ryzykowne dla prod).
5. **Testy** — backend (WebMvc/data Testcontainers), frontend (Vitest/RTL); brak czegokolwiek.

### Średni priorytet

6. **Admin UI treści** — CRUD talii/lekcji w aplikacji (obecnie CLI `tools/decks.js`).
7. **ETL napisów → talie** + integracja API tłumaczeń (pary uzupełniane automatycznie,
   przegląd ręczny przez `tools/decks.js check`).
8. **Sprzątanie osieroconych stanów fiszek** po trwałym usunięciu karty z talii.
9. **Statystyki nauki** — streaki, XP, historie sesji; wykresy na Profilu.
10. **Licznik pomyłek w fiszkach** wpływający na wynik sesji (dziś „nie znam" nie karze).

### Niski priorytet / rozważane

11. i18n interfejsu; kolejne języki poza PL→EN.
12. Nagrania audio/wymowa (obecnie TTS przeglądarki).
13. Offline (PWA), powiadomienia push do powtórek.
14. Gamifikacja: ligi, osiągnięcia.

## 5. Decyzje architektoniczne (ADR-lite)

| # | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Stabilne `cardId` w treści i bazie | usuwanie/dodawanie/reorganizacja talii nie może przesuwać postępu użytkowników |
| 2 | Uniwersalny schemat `front/back` + metadane języków | jeden mechanizm dla języków i zestawów terminologicznych |
| 3 | Postęp i wybór kursu na backendzie (Postgres) | trwałość między urządzeniami; fundament pod auth |
| 4 | Ustawienia typów pytań w localStorage z wersjonowaną migracją | preferencje UI nie wymagają backendu; nowe typy włączają się automatycznie |
| 5 | `AppShell` jako jedyna powłoka layoutu | eliminuje rozjazdy szerokości/struktury między widokami |
| 6 | Treść w JSON w repo, narzędzie CLI jako bramka jakości | treść wersjonowana z kodem; agent i człowiek pracują tym samym narzędziem |
| 7 | Jeden pakiet na domenę backendu; ≤5 funkcji/plik, ≤25 linii | czytelność i wymuszenie małych jednostek |
| 8 | Użytkownik demo zamiast auth (na ten etap) | szybki MVP; auth osobnym krokiem bez zmiany kontraktu API |

## 6. Znane problemy i ryzyka

- **Cache Vite na `/mnt/d`** (brak inotify przez granicę Windows→WSL) — zmiany „nie działają";
  fix: restart kontenera frontendu (szczegóły w `AGENTS.md` §1).
- **Wyścig na starcie prod** — nginx wstaje przed backendem; pierwsze żądania dadzą 502 (~10 s).
- **`ddl-auto: update`** — wygodne w dev, niebezpieczne w prod; do zastąpienia Flywayem.
- **Osierocone stany fiszek** po trwałym usunięciu karty z talii (patrz roadmapa pkt 8).
- **JWT**: `jwt.secret` w `application.yml` bez implementacji — nie traktować jako gotowej funkcji.

## 7. Jak uruchomić (ściągawka)

```bash
make dev        # tryb developerski: :5173 (frontend), :8080 (API), hot-reload
make up         # produkcja lokalna: :80 (uwaga na ~10 s wyścigu na starcie)
make rebuild    # prod po zmianach w kodzie
node tools/decks.js check   # bramka jakości talii (z katalogu learning-app)
```
