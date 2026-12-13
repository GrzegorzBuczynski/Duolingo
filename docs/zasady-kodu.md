# Zasady kodu

> **W skrócie:** jedna powłoka `AppShell`, kurs w adresie, pierwsza linia = tytuł + „Wróć”;
> backend: pakiet na domenę, DTO-rekordy, schemat tylko przez Flyway, użytkownik tylko z `CurrentUser`;
> ID kart/pojęć/talii są nietykalne. Czytaj przed zmianą struktury frontendu lub backendu.

## Frontend (`learning-app/frontend/src`)

- **Powłoka tylko w `components/layout/AppShell.jsx`** (kontener + topbar + `#view` + dolna nawigacja).
  Nigdy nie duplikuj tej struktury w stronach. Warianty: `tabs` (topbar + `BottomNav`), `session`
  (lekcja, fiszki, pary — bez dolnej nawigacji), `bare` (logowanie).
- **Pierwsza linia:** `PageBar`/`SessionBar` (`components/layout/SessionBar.jsx`) — tytuł po lewej
  (+ dopisek, np. licznik), `BackButton` przy prawej krawędzi. Powrót przez `hooks/useBack.js`
  (historia, a bez niej fallback). Ikony liniowe w `components/layout/icons.jsx`, nie znaki tekstowe.
- **Strony kursu** (`/c/:courseId/...`) używają `CoursePage` (guard ładowania i nieznanego kursu).
  Domyślny topbar to chip kursu — tylko ekrany główne (Nauka, Ścieżka); podstrony podają własny `topbar`.
- **Kurs jest w adresie** (trasy w `App.jsx`), nie w stanie komponentu. Tryb kontenera też w adresie (`?box=N`).
- **Panele renderowane warunkowo** (JSX `&&`) — zero klas `.show`/`.hidden` (dotyczy też `Sheet`).
- **Jedno miejsce na listy:** zakładki główne (`TABS`) w `BottomNav.jsx`; typy pytań (`QUESTION_TYPES`)
  w `state/settings.js`; doping w `components/quiz/cheers.js`; katalog kursów raz przez `state/courses.js`.
- **Kontenery przez jedno API:** Fiszki, Pary i Wpisywanie biorą karty z `POST .../session` i wysyłają `answer`;
  Fiszki i Pary na ścieżce `track=cards` (wspólne kontenery), Wpisywanie na `track=type` (własne).
- **Ustawienia i preferencje** w `localStorage` z wersjonowaną migracją (`state/settings.js`, `state/pins.js`);
  zmiana formatu = nowa wersja/klucz + migracja starego.
- **Łańcuch szerokości** (nie psuć): `#root (width:100%) → .container (max-width:400px) → #view (width:100%)`.
  React wstawia `#root` między `body` a aplikację — bez reguły na `#root` kontener kurczy się do treści.
- **Dane z API:** każdy komponent obsługuje „jeszcze nie ma danych” (guard w rodzicu albo w komponencie).
- Kolory wyłącznie przez zmienne CSS z `:root` w `index.css`.

## Backend (`learning-app/backend/src/main/java/com/mojelingo`)

- Jeden pakiet na domenę: `content/`, `flashcards/`, `progress/`, `user/`, `config/`. Ok. 5 metod na klasę;
  czystą logikę wydzielaj do klas bez bazy (wzór: `RoundPlanner` + `RoundPlannerTest`).
- DTO jako rekordy; pola JSON zgodne z plikami źródłowymi (`correct_order`, `lessonTitle`).
  Pola `file` w `LessonSummary`/`DeckSummary` i `vocab` w `CourseDto` mają `WRITE_ONLY` — nie wyciekają w API.
- **Treść** ładuje `ContentService` raz przy starcie (`content/index.json` → `content/<kurs>/course.json`
  → talie z plików i z zestawów słownictwa). **ID talii unikalne globalnie** — duplikat = backend nie wstanie.
- **Schemat bazy wyłącznie przez Flyway** (`resources/db/migration/V<n>__opis.sql`), Hibernate `validate`.
  Nowa kolumna = nowa migracja; wykonanej migracji się nie edytuje.
- **Użytkownik tylko z `user/CurrentUser.require()`** (konto zalogowane w sesji; bez logowania 401).
  Nowe endpointy pod `/api/**` są automatycznie tylko dla zalogowanych; bez logowania tylko `/api/auth/**`.
  POST/PUT/DELETE wymagają nagłówka CSRF — axios (`api/client.js`) dodaje go sam, `curl` musi odesłać `XSRF-TOKEN`.
- Równoległe wywołania zmieniające stan talii szereguj blokadą wiersza (wzór: `DeckProgressRepository.lock`).
- Strefa czasowa „dziś”: `app.timezone` (bean `Clock`, `config/TimeConfig`).
- Adresy audio: prefiks `app.media-base-url` (`MEDIA_BASE_URL`) — nigdy na sztywno.

## Identyfikatory (postęp użytkowników się po nich kluczuje)

| ID | Przykład | Skąd | Zasada |
|---|---|---|---|
| karta z pliku | `d1_0042` | `tools/decks.js` | nie zmieniaj, nie używaj ponownie |
| pojęcie = karta słownictwa | `s1e0001`, `s1f0014` | pierwsze nagranie wiersza w `tools/vocab/<zestaw>.txt` | numerów nagrań nie przenoś między wierszami |
| talia z pliku | `english-wiecej-01` (dawniej `deck_1`) | `course.json` | unikalne globalnie |
| talia słownictwa | `fr_es-slownictwo_1-02` | `<kurs>-<zestaw>-<kategoria>` | zmiana ID kursu = utrata postępu talii |

## Lekcje z pracy agentów w tym repo

- Po każdej edycji pliku sprawdź jego zawartość na dysku (znany przypadek: narzędzie edycji wstawiło
  do pliku własne rozumowanie albo zgłosiło sukces bez zmiany — wtedy odtwórz plik od zera).
- PowerShell psuje wyświetlanie UTF-8 („krzaki”). Wiarygodny test zawartości:
  `[IO.File]::ReadAllText((Resolve-Path "<plik>"), [Text.Encoding]::UTF8).Contains("<fragment>")`.
- Zagnieżdżone cudzysłowy w `wsl -e bash -c "..."` się kruszą — złożone polecenia zapisz do pliku `.sh`
  i uruchom `wsl -e bash /mnt/.../skrypt.sh`. Z Git Bash: `MSYS_NO_PATHCONV=1 wsl -e ...`.
- Edycje masowe skryptem `node -e` z odwrotnymi apostrofami (template string) psują się w bashu —
  dla takich zmian używaj zwykłej edycji pliku.
- **Dane w bazie to dane właściciela.** Testy wykonuj na kursie, którego właściciel nie używa (np. `fr_es`),
  i kasuj wyłącznie po dokładnym `course_id` / `deck_id` (nigdy „wszystko poza…”); przed migracją lub kasowaniem — dump.
  Stan kart jest wspólny dla kursu, więc test na „osobnej talii” tego samego kursu zmienia też kolektor.
- Weryfikacja UI: Playwright w kontenerze (`mcr.microsoft.com/playwright:v1.49.1-jammy`, `--network host`),
  skrypt w katalogu roboczym, zrzuty ekranu do obejrzenia ([uruchamianie.md](uruchamianie.md#testy)).
  Playwright nie klika przycisków z `aria-disabled="true"` — w teście `click({ force: true })`.

## Git

- Gałąź robocza: `refactor/frontend-backend-split`; remote `origin`.
- `dist/`, `node_modules/`, `data/`, `learning-app/media/`, `.env` są ignorowane — bez wyjątków.
- `package-lock.json` w gicie zawsze (wymaga go `npm ci` w obrazie prod).
- Commit tylko na prośbę właściciela.
