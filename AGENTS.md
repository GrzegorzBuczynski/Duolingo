# AGENTS.md — instrukcje dla agenta pracującego w tym repo

Projekt: **MojeLingo** — React (Vite) frontend + Spring Boot backend + PostgreSQL, uruchamiany w Dockerze pod WSL.
Środowisko pracy: Windows (PowerShell) + WSL + Docker Desktop; kod na `/mnt/d` (dysk Windows).

---

## 1. Cache Vite — NAJWAŻNIEJSZA PUŁAPKA

**Objaw:** zmiany w plikach frontendu „nie działają", przeglądarka pokazuje stary kod, F5 nie pomaga.

- Projekt leży na `/mnt/d` (dysk Windows) → **zdarzenia zmian plików nie docierają do kontenera**
  (brak inotify przez granicę Windows→WSL). Vite siedzi na przeterminowanym cache transformów.
- **F5 nie pomaga** — serwer sam serwuje stary kod. Zanim zaczniesz debugować kod:

```bash
docker compose -f learning-app/infra/docker-compose.dev.yml restart frontend
```

- **Weryfikacja „co faktycznie serwuje Vite"** (zawsze przed wnioskowaniem o błędzie w kodzie):

```
GET http://localhost:5173/src/<ścieżka-pliku>   →  sprawdź czy treść zawiera NOWY marker
```

  Wydajność porównawcza: sprawdź też `http://localhost:5173/src/index.css` pod kątem nowych reguł CSS.

- Opcja `usePolling: true` w `vite.config.js` rozwiązuje auto-odświeżanie, ale wymaga restartu
  kontenera — na razie świadomie NIE włączona (decyzja właściciela projektu).

## 2. Tryby uruchomienia — nie mieszaj

| Tryb | Komenda | Adres | Zmiany w kodzie |
|---|---|---|---|
| **dev** | `make dev` / `make dev-up` | :5173 | wolumeny — BEZ rebuildu (ale restart kontenera frontendu, patrz §1) |
| **prod** | `make up` / `make rebuild` | :80 | kod wypiekany w obraz — każda zmiana = `make rebuild` |

- Debugowanie „dlaczego zmiana nie działa" w trybie **prod** nie ma sensu — przełącz na dev.
- `npm ci` w prod-Dockerfile wymaga **`package-lock.json`** — NIGDY go nie usuwaj;
  po zmianie zależności generuj przez `npm install` (najlepiej w kontenerze `node:20`).

## 3. Wyścig na starcie (502 Bad Gateway)

- Nginx (prod) wstaje w ~1 s, Spring Boot potrzebuje ~5 s.
- Pierwsze kliknięcia zaraz po `make up` dadzą 502 — **poczekaj ~10 s** zanim uznasz, że backend padł.
- Diagnostyka: `docker compose -f learning-app/infra/docker-compose.yml logs backend --tail 40`.

## 4. Architektura frontendu — zasady nienaruszalne

- **Powłoka layoutu istnieje TYLKO w `components/layout/AppShell.jsx`**
  (kontener + topbar + `#view`). Nigdy nie duplikuj tej struktury w stronach.
  Nowe strony (`Login`, `Profile`) dostają AppShell — bez wyjątków.
- **Panele renderowane warunkowo** (JSX `if`/`&&`) — zero klas `.show`/`.hidden`
  i ręcznego przełączania widoczności przez CSS.
- **Dane tabów** (`TABS`) tylko w `TabBar.jsx`; **typy pytań** tylko w `state/settings.js`.
- **Globalny łańcuch szerokości** (nie psuć!): `#root (width:100%) → .container (max-width:400px)
  → #view (width:100%)`. Pamiętaj: React wstawia `#root` między `body` a aplikację —
  bez reguły na `#root` kontener kurczy się do szerokości treści (_historyczny bug różnej
  szerokości zakładek_).
- **Komponenty dostające dane z API muszą obsłużyć stan „jeszcze nie ma danych"**
  (async fetch). Guard w rodzicu LUB w komponencie (`if (!course) return <p>Ładowanie...</p>`).
  Historyczny crash: `LessonTree` na `course.lessons` przy pustym manifeście.

## 5. Backend — zasady

- Jeden pakiet na domenę: `content/`, `progress/`, `user/`. Maks. ~5 metod na klasę.
- DTO jako rekordy; pola JSON pasują do plików źródłowych (`correct_order`, `lessonTitle`).
- `LessonSummary.file` ma `@JsonProperty(access = WRITE_ONLY)` — nie wycieka w API.
- Postęp użytkownika: tabela `progress`, unique `(user_id, course_id, lesson_id)`,
  upsert w `ProgressService`. Auth/JWT — osobny etap; na razie użytkownik demo
  (`DemoUserInitializer`, username=`demo`).

## 6. Narzędzia agenta — twarde lekcje z tej sesji

- **`edit_existing_file` bywa zawodny**: 2× wstawił wewnętrzne rozumowanie do pliku
  (korupcja), 1× zgłosił sukces bez zmiany. **Standard: usuń plik + `create_new_file` od zera.**
- **Po każdej edycji/tworzeniu — weryfikacja zawartości na dysku.** Marker korupcji:
  plik zawiera tekst typu `The user wants` → odtworzyć od zera, nie edytować dalej.
- **PowerShell maliści UTF-8 przy wyświetlaniu** („krzaki" typu `憰`, `坅` = zwykle tylko
  artefakt konsoli). Wiarygodny test zawartości — wyłącznie boolean:

```powershell
[IO.File]::ReadAllText((Resolve-Path "<plik>"), [Text.Encoding]::UTF8).Contains("<polski fragment>")
```

- **Cudzysłowy PS→WSL**: zagnieżdżone cudzysłowy w `wsl -e bash -c "..."` się kruszą.
  Używaj wzorca: PS double-quote na zewnątrz, pojedyncze wewnątrz, zero `\"`-escape;
  unikaj `$()` i `$var` wewnątrz. Przy skomplikowanych skryptach — plik `.sh` na dysku
  i `wsl -e bash /mnt/d/.../skrypt.sh`.
- **Testy szybkich zmian bez rebuildu** (frontend): kontener jednorazowy
  `docker run --rm -v '<projekt>/frontend:/src' node:20 sh -c '...'` — praca na wewnętrznym
  dysku kontenera (montowanie NTFS/9p jest bardzo wolne przy tysiącach plików),
  wyniki (`package-lock.json`, `dist`) kopiować z powrotem na `/src`.

## 7. Diagnostyka — kolejność przy „coś nie działa"

1. Co serwuje Vite? (§1 — fetch pliku, szukaj markera)
2. Logi backendu: `logs backend --tail 40`
3. Status kontenerów: `docker compose ... ps`
4. API bezpośrednio: `curl localhost:8080/api/...` (ominięcie nginx)
5. Dopiero potem: czytanie kodu.

## 8. Git

- `dist/`, `node_modules/` — już ignorowane (learning-app/.gitignore); nie dodawać wyjątków.
- Gałąź robocza: `refactor/frontend-backend-split`. Remote: `origin` (bez `demo` na originie).

## 9. Fiszki i talie — obowiązkowe narzędzie

- Zanim cokolwiek zrobisz z plikami `backend/src/main/resources/content/deck_*.json`,
  przeczytaj **`learning-app/tools/README.md`** i używaj narzędzia (z katalogu `learning-app`):

```bash
node tools/decks.js check      # duplikaty wewnatrz + MIEDZY plikami, braki ID, statystyki
node tools/decks.js fix        # migracja pl/en -> front/back, dedup, nadanie ID
node tools/decks.js add deck_1 "kot" "cat"    # odmawia przy duplikacie (--force wymusza)
node tools/decks.js remove deck_1 "kot"
```

- Karta ma stabilne `id` + `front`/`back`; talia ma `frontLang`/`backLang`.
  **Nigdy nie zmieniaj istniejących `id`** — postęp użytkowników w bazie kluczuje się po `cardId`.
- Nie edytuj talii ręcznie bez uruchomienia `check` po zmianie (narzędzie wykryje błędy,
  których nie widzisz).
- Po każdej zmianie treści talii zrestartuj backend (czyta treść przy starcie):

```bash
docker compose -f learning-app/infra/docker-compose.dev.yml restart backend
```

- `check` zwraca kod 1 przy problemach — traktuj jako bramkę jakości przed commitem.
