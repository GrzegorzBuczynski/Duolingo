# Uruchamianie i utrzymanie

> **W skrócie:** Dev: `make dev` → http://localhost:5173. Po zmianie frontendu **restart kontenera `frontend`**
> (cache Vite na `/mnt/d`), po zmianie backendu/treści restart `backend`. Baza w wolumenie `infra_pgdata-dev`;
> przed migracją lub kasowaniem dump do `data/backups/`. Czytaj przy uruchamianiu, problemach i testach.

Środowisko: Windows + Docker w **WSL**, kod na `D:` (`/mnt/d/...`). Komendy `make` i `docker compose`
uruchamiaj w WSL z katalogu głównego repo (`/mnt/d/Programowanie/MojeLingo Pro`).

## Tryby

| Tryb | Start | Adres | Zmiany w kodzie |
|---|---|---|---|
| **dev** | `make dev` (z budowaniem) / `make dev-up` | http://localhost:5173 | kod z wolumenów — bez przebudowy obrazów |
| **prod** | `make up` / `make rebuild` | http://localhost | kod wypiekany w obrazy — każda zmiana = `make rebuild` |

Zatrzymanie: `make dev-down` / `make down`. Logi prod: `make logs`.

### Tryb dev

Kontenery (`learning-app/infra/docker-compose.dev.yml`):

| Usługa | Co robi | Port |
|---|---|---|
| `frontend` | Vite (React); proxy `/api` → backend, `/media` → media | 5173 |
| `backend` | `mvn spring-boot:run` (Spring Boot, Java 21); cache Mavena w wolumenie `infra_m2` | 8080 (tylko w WSL) |
| `media` | nginx z nagraniami `learning-app/media` (ta sama konfiguracja co prod) | — |
| `db` | PostgreSQL 15, dane w wolumenie `infra_pgdata-dev` | 5432 |

**Po zmianach:**

| Zmieniłeś… | Zrób |
|---|---|
| frontend (`src/`) | `docker compose -f learning-app/infra/docker-compose.dev.yml restart frontend` — pliki na `/mnt/d` nie wysyłają zdarzeń do kontenera, Vite inaczej serwuje stary kod |
| backend (Java) | `... restart backend` (kompiluje się przy starcie, ~20 s) |
| treść (`resources/content`, `tools/vocab.js build`) | `... restart backend` (treść czytana przy starcie) |
| `vite.config.js`, compose | `... up -d` |

Sprawdzenie, co faktycznie serwuje Vite: `curl -s localhost:5173/src/App.jsx | grep <nowy fragment>`.

### Tryb prod

- Wymaga pliku `learning-app/infra/.env` (wzór: `.env.example`) z `POSTGRES_USER` i `POSTGRES_PASSWORD`.
- nginx (`infra/nginx/nginx.conf`) serwuje statykę, `/api` → backend i `/media` (nagrania).
- Zaraz po `make up` nginx wstaje szybciej niż backend — przez ~10 s możliwe 502.

## Baza danych

- Schemat zmienia **wyłącznie Flyway**: `backend/src/main/resources/db/migration/V<n>__opis.sql`.
  Hibernate ma `ddl-auto: validate` (tylko sprawdza zgodność encji). Nowa kolumna = nowa migracja;
  migracji, która już się wykonała, nie edytuje się.
- Dane są w **nazwanym wolumenie** (`infra_pgdata-dev` / `pgdata`) — przeżywają `docker compose down`.
  Kasuje je dopiero `down --volumes` albo `make fclean`.
- Konsola SQL: `docker exec -it infra-db-1 psql -U admin -d app`.

### Kopie bazy

```bash
# kopia (data/ jest poza gitem)
docker exec infra-db-1 pg_dump -U admin -d app --no-owner --no-privileges \
  > "/mnt/d/Programowanie/MojeLingo Pro/data/backups/app-$(date +%F).sql"

# odtworzenie do PUSTEJ bazy (np. nowy wolumen): zatrzymaj backend, wczytaj, uruchom backend
docker compose -f learning-app/infra/docker-compose.dev.yml stop backend
docker exec -i infra-db-1 psql -v ON_ERROR_STOP=1 -U admin -d app < data/backups/<plik>.sql
docker compose -f learning-app/infra/docker-compose.dev.yml start backend
```

Rób kopię przed każdą migracją bazy i przed ręcznym kasowaniem danych.

## Pierwsze uruchomienie po sklonowaniu repo

1. Oryginalne nagrania do `data/<zestaw>/` (nie są w gicie).
2. `cd learning-app && node tools/audio.js build ../data/hiszpanski_slownictwo_1 --lang es --set slownictwo_1`
   (i to samo dla `fr`) — [narzedzia/audio.md](narzedzia/audio.md#pełny-proces-od-zera).
3. `make dev`.

## Typowe problemy

| Objaw | Przyczyna / rozwiązanie |
|---|---|
| zmiana we frontendzie „nie działa”, F5 nie pomaga | cache Vite — restart kontenera `frontend` |
| backend: `Unable to find a single main class` | stare klasy w `backend/target` — usuń katalog `backend/target` i zrestartuj backend |
| backend nie startuje: `Zduplikowane ID talii` | dwie talie o tym samym ID w różnych kursach — popraw `course.json` (`node tools/decks.js check`) |
| backend nie startuje: `Schema-validation` | encja nie zgadza się z bazą — brakuje migracji Flyway |
| brak dźwięku na fiszkach (404 na `/media/...`) | `learning-app/media` puste lub nieaktualne — `audio.js build`, potem `vocab.js check` |
| `localhost:8080` nie odpowiada z Windows | Docker działa w WSL; API testuj przez `localhost:5173/api/...` albo `wsl -e curl localhost:8080/...` |
| z Git Bash `wsl -e docker ...` psuje ścieżki `/mnt/...` | poprzedź komendę `MSYS_NO_PATHCONV=1` |
| 502 zaraz po `make up` (prod) | nginx wstaje szybciej niż backend — odczekaj ~10 s |
| `npm ci` w obrazie prod nie działa | brak/nieaktualny `package-lock.json` — wygeneruj `npm install` w kontenerze `node:20`, nigdy nie usuwaj pliku |

**Kolejność diagnostyki** („coś nie działa”): 1) co serwuje Vite (`curl -s localhost:5173/src/<plik>`),
2) logi backendu (`docker compose -f learning-app/infra/docker-compose.dev.yml logs backend --tail 40`),
3) status kontenerów (`... ps`), 4) API bezpośrednio (`wsl -e curl localhost:8080/api/...`), 5) dopiero kod.

Automatyczne odświeżanie Vite (`usePolling: true` w `vite.config.js`) jest świadomie wyłączone
(decyzja właściciela) — stąd ręczny restart kontenera.

## Testy

```bash
# backend (jednorazowy kontener z Mavenem, nie rusza działającego dev)
docker run --rm -v "/mnt/d/Programowanie/MojeLingo Pro/learning-app/backend:/src:ro" -v infra_m2:/root/.m2 \
  maven:3.9-eclipse-temurin-21 sh -c 'cp -r /src /w && rm -rf /w/target && cd /w && mvn test'

# frontend: build produkcyjny jako test kompilacji
docker run --rm -v "/mnt/d/Programowanie/MojeLingo Pro/learning-app/frontend:/src:ro" node:20 sh -c \
  'mkdir /w && cd /src && tar --exclude=node_modules --exclude=dist -cf - . | (cd /w && tar xf -) && cd /w && npm ci && npx vite build'

# treść
cd learning-app && node tools/decks.js check && node tools/vocab.js check && node tools/course.js check
```

### Logowanie w testach

Aplikacja wymaga logowania. Do testów zakładaj **osobne konto testowe** (nigdy nie przejmuj konta demo
i nie loguj się na konto właściciela), a po teście usuń je po dokładnej nazwie:

```bash
B=http://localhost:5173; J=/tmp/j.txt
curl -s -o /dev/null -b $J -c $J $B/api/auth/status                       # ciasteczko XSRF-TOKEN
X=$(grep XSRF-TOKEN $J | awk '{print $7}')
curl -s -b $J -c $J -X POST -H 'Content-Type: application/json' -H "X-XSRF-TOKEN: $X" \
  -d '{"username":"test_agent","password":"haslo-testowe-1","claimDemo":false}' $B/api/auth/register
curl -s -b $J $B/api/users/me                                              # zalogowany
# sprzatanie (psql): DELETE FROM spring_session WHERE principal_name='test_agent';
#                    DELETE FROM users WHERE username='test_agent';  (najpierw usun jego postep, jesli byl)
```

W Playwright: wypełnij formularz `/login` (przełącz na „Załóż konto”, **odznacz** „Przejmij postępy”, jeśli widać).
Konfiguracja: `APP_REGISTRATION_OPEN` (domyślnie `true`), `APP_CLAIM_DEMO` (`true`), `SESSION_COOKIE_SECURE`
(`true` za HTTPS).

### Testy UI w przeglądarce (Playwright w kontenerze)

Skrypt `.mjs` w dowolnym katalogu roboczym (np. `S=/mnt/c/.../shots`, wyniki w `$S/out`), aplikacja dev działająca:

```bash
docker run --rm --network host -v "$S:/work" mcr.microsoft.com/playwright:v1.49.1-jammy sh -c \
  'mkdir /p && cd /p && npm init -y >/dev/null && npm i playwright@1.49.1 --silent && cp /work/test.mjs . && node test.mjs'
```

- W skrypcie `chromium.launch()`, adres `http://localhost:5173/...`, zrzuty `page.screenshot({ path: '/work/out/x.png' })`.
- Ustawienia testu przez `page.addInitScript(() => localStorage.setItem('mojelingo_settings', ...))`.
- **Fiszki i pary zmieniają bazę** — testuj na kursie, którego właściciel nie używa (np. `fr_es`; sprawdź
  `SELECT course_id, count(*) FROM flashcard_state GROUP BY 1`), a po teście:
  `DELETE FROM flashcard_state WHERE course_id='fr_es'` i `DELETE FROM deck_progress WHERE deck_id LIKE 'fr\_es-%'`.
- Polskie znaki na zrzutach z kontenera bywają pogrubione (brak fontów) — to nie błąd aplikacji.
