# MojeLingo — dokument projektu

> **W skrócie:** Nauka języków: ścieżka lekcji + fiszki (4 kontenery, przebiegi) + pary + wpisywanie + audio;
> kurs = para języków nad zestawem pojęć. React/Vite · Spring Boot · PostgreSQL · nginx. Etapy 0–2 gotowe,
> następny: Słuchanie albo konta (etap 3). Czytaj przy planowaniu i zmianach architektury.

> Cel, architektura, kontrakt API, decyzje i plan. Stan na 2026-12-13.
> Uruchamianie: [uruchamianie.md](uruchamianie.md). Zasady pracy w repo: [`AGENTS.md`](../AGENTS.md).

## 1. Cel

Aplikacja do nauki łącząca:

1. **Ścieżkę lekcji** (styl Duolingo) — krótkie lekcje z różnymi typami zadań, błędne pytania wracają
   na koniec kolejki, wynik liczony z pierwszego podejścia.
2. **Fiszki** — system Leitnera z 4 kontenerami i przebiegami ([fiszki.md](fiszki.md)), przesuwanie
   kart jak w Tinderze, nagrania audio.
3. **Ćwiczenia ze słówek** — Pary i Wpisywanie na kartach tych samych talii.

**Wymienność języków:** słownictwo jest zapisane jako pojęcia w wielu językach, a kurs to para
języków — można uczyć się francuskiego z polskiego albo z hiszpańskiego bez zmian w danych
([narzedzia/slownictwo.md](narzedzia/slownictwo.md)).

Skala docelowa: dziś jeden użytkownik (właściciel), w planie 1000+ — stąd konta, serwowanie audio
przez nginx z cache i migracje bazy.

## 2. Architektura

| Warstwa | Technologia | Dev | Prod |
|---|---|---|---|
| Frontend | React 18 + Vite + react-router + axios | :5173 (proxy `/api`, `/media`) | nginx :80 |
| Backend | Spring Boot 3.5 (Java 21), web + data-jpa + Flyway | :8080 | :8080 (jar) |
| Baza | PostgreSQL 15 (nazwany wolumen) | :5432 | :5432 |
| Audio | pliki AAC w `learning-app/media`, serwowane przez nginx | kontener `media` | blok `/media/` w nginx |

### Frontend (`learning-app/frontend/src`)

- **Powłoka:** `components/layout/AppShell.jsx` — jedyne miejsce z kontenerem, topbarem, `#view`
  i dolną nawigacją. Warianty: `tabs`, `session` (lekcja/fiszki), `bare`.
- **Nawigacja:** dolne zakładki Nauka · Ścieżka · Postęp · Profil (`BottomNav.jsx`); przełącznik kursu
  (`CourseSwitcher.jsx`, arkusz od dołu) tylko na Nauce i Ścieżce. W podwidokach pierwsza linia to tytuł
  i „← Wróć” po prawej (`PageBar`/`SessionBar`, `BackButton`, `hooks/useBack.js`). Szczegóły UI: [interfejs.md](interfejs.md).
- **Trasy (`App.jsx`):**

  | Adres | Ekran |
  |---|---|
  | `/` | przekierowanie do ostatniego kursu |
  | `/c/:courseId` | Nauka: karta fiszek, „Kontynuuj ścieżkę”, kafelki trybów |
  | `/c/:courseId/path` | Ścieżka (działy i lekcje) |
  | `/c/:courseId/decks?mode=cards\|pairs\|type` | lista talii (przypięte + „Wszystkie talie”) |
  | `/c/:courseId/decks/:deckId/cards[?box=N]` | fiszki: przebieg albo wybrany kontener |
  | `/c/:courseId/decks/:deckId/pairs[?box=N]` | pary (z kontenerów) |
  | `/c/:courseId/decks/:deckId/type` | wpisywanie (własne kontenery) |
  | `/c/:courseId/decks/:deckId/excluded` | wyrzucone karty |
  | `/c/:courseId/lesson/:lessonId` | lekcja |
  | `/stats`, `/profile`, `/profile/settings` | Postęp, Profil, Ustawienia |

- **Stan:** `state/courses.js` (katalog kursów pobierany raz), `state/settings.js` (localStorage,
  wersjonowane: typy zadań, maksimum kontenera 1, autoodtwarzanie, strona karty), `state/pins.js`
  (przypięte talie). Postęp nauki jest w bazie.

### Backend (`learning-app/backend/src/main/java/com/mojelingo`)

| Pakiet | Zawartość |
|---|---|
| `content/` | `ContentService` — katalog treści ładowany przy starcie (kursy, kolektory, talie z plików i z zestawów słownictwa, `VocabDeckBuilder`), `LessonService`, `VerbCatalog`/`VerbService` (czasowniki), `CourseController` |
| `flashcards/` | `BoxPolicy` (reguły), `RoundPlanner` (plan przebiegu), serwisy sesji/odpowiedzi/statystyk, `FlashcardController`; encje `FlashcardState`, `DeckProgress` |
| `progress/` | postęp lekcji (upsert w `ProgressService`) |
| `gamification/` | pasmo nauki: `ActivityRepository` (tabela `activity_days`, wiersz na dzień), `StreakCalculator` (pasmo i zamrożenia wyliczane z dni), `StreakController` |
| `user/` | `User` (hasło BCrypt, rola `OWNER`/`USER`), `CurrentUser` (konto z sesji), `UserController` |
| `auth/` | `SecurityConfig` (sesja + CSRF dla SPA), `AuthController` (`/api/auth/*`: status, login, register, logout, media), `AuthService` (rejestracja, przejęcie konta demo), `InviteService`/`InviteController` (kody zaproszeń: SHA-256 w bazie, zużycie warunkowym UPDATE w transakcji rejestracji, przełącznik w `app_settings`), `LoginAttempts` (też zgadywanie kodów) |
| `feedback/` | uwagi i zgłoszenia błędów: `FeedbackRepository` (tabela `feedback`, miejsce zgłoszenia jako JSON), `FeedbackService` (limity), `FeedbackController` |
| `config/` | `TimeConfig` (zegar w strefie `app.timezone`) |

Schemat bazy: Flyway `resources/db/migration` (V1 baseline, V2 kursy, V3 i V4 fiszki, V5 stan kart per kurs, V6 osobne ścieżki postępu `track`, V7 logowanie, V8 ustawienia, V9 zaproszenia, V10 dni aktywności, V11 uwagi i zgłoszenia, V12 ocena zgłoszeń i zaufanie konta),
Hibernate `validate`.

### Treść (`backend/src/main/resources/content`)

```
index.json                    kolejność kursów
english/course.json           lekcje (path: działy -> lekcje), talie z plików (decks), słownictwo (vocab)
english/lessons/en_1.json …
english/decks/wiecej/*.json   „… (więcej)”: angielskie słowa spoza słownictwa, podgrupy kolektora „Więcej słów”
collectors/podstawy.json …    kolektory: manifesty {title, parts: ["slownictwo_1/15", "english-wiecej-01"…]} -> talia <kurs>-<nazwa>
es_pl/ fr_pl/ fr_es/ es_fr/   kursy słownictwa: tylko course.json (para języków + "vocab")
<kurs>/stories/<id>.json      opowieści (zdania, tłumaczenia, słowniczek, nagrania z tools/tts.js)
verbs/                        czasowniki: index.json (lista), tenses.json, items/<ID>.json (tools/verbs.js)
programming/                  lekcje JS/HTML
vocab/slownictwo_1.json       zestaw pojęć (budowany przez tools/vocab.js)
```

### Audio

Nagrania → `tools/tts.js` (Piper / głos Windows, AAC 48 kbps mono, nazwa z hashem) → `media/<język>/tts/` → nginx z
`Cache-Control: immutable` i page cache systemu (RAM). Prefiks adresów `MEDIA_BASE_URL` pozwala
przenieść pliki do CDN bez zmian w kodzie. Szczegóły: [narzedzia/opowiesci.md](narzedzia/opowiesci.md#serwowanie-media).

## 3. API

```
GET    /api/courses                                → kursy (path, decks z cardCount, lang, sourceLang)
GET    /api/courses/{c}/lessons/{l}                → pytania lekcji
GET    /api/courses/{c}/stories/{s}                → opowieść (adresy nagrań z prefiksem media)
GET    /api/courses/{c}/verbs                      → lista czasowników (id, level, text, translation)
GET    /api/courses/{c}/verbs/{v}                  → odmiana w czasach z odpowiednikami, przykłady, słowniczek
GET    /api/users/me                               → {username, lastCourseId, startedCourses}
PUT    /api/users/me/last-course                   → zapis ostatniego kursu
PUT    /api/users/me/password {currentPassword, newPassword} → zmiana hasła (wylogowuje inne sesje konta)
GET    /api/users/me/preferences | PUT             → ustawienia i przypięte talie konta (JSON, 204 = brak)
GET    /api/invites | POST {count, days, note}       → kody zaproszeń (tylko OWNER; POST zwraca jawne kody raz)
DELETE /api/invites/{id}                           → unieważnienie niewykorzystanego kodu
GET    /api/invites/settings | PUT {inviteRequired} → przełącznik „rejestracja tylko z kodem”
GET    /api/feedback                               → własna notatka i nierozpatrzone zgłoszenia
PUT    /api/feedback/note {text}                   → zapis notatki (pusty tekst usuwa)
POST   /api/feedback/reports {kind, text, context, target} → zgłoszenie błędu (kind: ui, audio, typo, other)
DELETE /api/feedback/reports/{id}                  → wycofanie własnego zgłoszenia
GET    /api/feedback/all | PUT /all/{id}/done | /rejected | DELETE /all/{id} → wszystkie zgłoszenia (tylko OWNER)
GET    /api/progress | PUT                         → postęp lekcji
DELETE /api/progress/{courseId}                    → reset całego postępu w kursie (lekcje + fiszki/pary/wpisywanie)
GET    /api/streak                                 → pasmo nauki, zamrożenia i bieżący tydzień
/api/flashcards/...                                → patrz fiszki.md#api
```

## 4. Decyzje (ADR-lite)

| # | Decyzja | Dlaczego |
|---|---|---|
| 1 | Stabilne ID kart (`d1_0001`, `s1e0001`) w treści i bazie | zmiany talii nie przesuwają postępu |
| 2 | Słownictwo jako pojęcia w wielu językach, kurs = para języków | uczenie się z dowolnego języka bez duplikowania danych |
| 3 | Stan karty per (użytkownik, kurs, karta); przebiegi per talia | kolektor i podgrupa to te same karty — jeden postęp słowa; `deck_id` w stanie = talia ostatniego pokazania |
| 4 | Leitner oparty o częstotliwość (przebiegi), nie daty | wybór właściciela; przewidywalny rytm nauki |
| 5 | Flyway + `ddl-auto: validate` | bezpieczne zmiany schematu przy prawdziwych danych |
| 6 | Audio przez nginx, nazwy z hashem, cache na rok | RAM daje page cache; Spring nie obsługuje plików; łatwe przejście na CDN |
| 7 | `AppShell` jako jedyna powłoka, kurs w adresie | spójny layout, działający przycisk „wstecz”, linki do talii |
| 8 | `CurrentUser` jako jedyne źródło użytkownika | logowanie podmienia jedną klasę |
| 9 | Sesja w ciasteczku httpOnly w bazie (Spring Session JDBC, 30 dni), CSRF w ciasteczku `XSRF-TOKEN`; nie JWT w localStorage | jedna domena za nginx; odporność na XSS, natychmiastowe wylogowanie, restart serwera nie wylogowuje |
| 13 | `/media/` za `auth_request`, tylko własne nagrania (`<język>/tts/`); nagrania wydawcy (FISZKI.pl) usunięte 2026-12-13 | aplikacja dla wielu użytkowników bez licencjonowanych treści |
| 10 | Fiszki i pary na jednych kontenerach (`track=CARDS`); wpisywanie na własnych (`TYPE`, od 2026-12-13) | rozpoznanie i wpisanie słowa to różne umiejętności — każda ma własny rytm powtórek |
| 11 | Dokumentacja wielopoziomowa (AGENTS.md → docs/README.md → dokumenty z „W skrócie”) | agent po resecie kontekstu czyta tylko to, czego potrzebuje |
| 12 | Kolektory jako manifesty podgrup (≤ 1000 kart), w kursie każde słowo raz | duże talie do codziennej nauki bez duplikowania danych; narzędzie `course.js` pilnuje spójności |

## 5. Plan

| Etap | Zakres | Stan |
|---|---|---|
| 0 | Flyway, treść per kurs, wolumen bazy, `.env` | gotowe |
| 1 | Nowy interfejs, nowe fiszki (kontenery, przebiegi, swipe, wyrzucanie), przypinanie talii, pary z kontenerami, doping | gotowe |
| 2 | Audio (konwersja, nginx), słownictwo ES/FR, pary języków | gotowe; do zrobienia: tryb Słuchanie |
| 3 | Konta: Spring Security, rejestracja/logowanie, konto demo → konto właściciela, `/media/` tylko dla zalogowanych | gotowe (2026-12-13); do zrobienia: ustawienia i przypięcia na koncie |
| 4 | Produkcja: VPS + HTTPS, kopie bazy, SMTP (weryfikacja e-mail, reset hasła) | kontenery, RPi (usługa systemd), HTTPS (Caddy), kopie — gotowe 2026-12-13 ([wdrozenie.md](wdrozenie.md)); do zrobienia: SMTP |

Propozycja z makietami: https://claude.ai/artifact/UUqnCrN4vEM6FUHpw36WYh

## 6. Znane ograniczenia

- Teksty wygenerowane (PL, EN i brakujące ES/FR) warto przejrzeć — poprawki w `tools/vocab/slownictwo_1.txt`.
- Nazwy kont rozróżniają wielkość liter; blokada po 5 złych hasłach jest w pamięci procesu (restart ją czyści).
- Wynik końcowy par (procent „z pierwszego podejścia”) nie uwzględnia błędnych prób — liczy je tylko
  przesuwanie kart w kontenerach.
- Cache Vite na `/mnt/d`: po zmianach frontendu restart kontenera ([uruchamianie.md](uruchamianie.md)).
