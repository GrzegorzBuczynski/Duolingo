# Interfejs

> **W skrócie:** Pierwsza linia podwidoku = tytuł + „← Wróć” po prawej; wybór kursu tylko na Nauce i Ścieżce; przypięte talie
> na wierzchu (odpinanie tylko na rozwiniętej liście); pary bez „Sprawdź”, z dopingiem nad „Dalej”.
> Czytaj przy zmianach UI lub pytaniach „jak działa ekran X”.

Opis ekranów, zachowań i zasad UI. Reguły nauki (kontenery, przebiegi): [fiszki.md](fiszki.md).
Kod: `learning-app/frontend/src`.

## Zasady (obowiązują w każdym nowym ekranie)

| Zasada | Jak |
|---|---|
| **Powrót do poprzedniego ekranu** | „← Wróć” (`components/layout/BackButton.jsx`) w **pierwszej linii, przy prawej krawędzi**. Cofa w historii (`hooks/useBack.js`); bez historii (wejście z linku) idzie do sensownego ekranu nadrzędnego. Tylko dolne zakładki nawigują bezpośrednio. |
| **Wybór kursu tylko na ekranach głównych** | Chip kursu (`CourseSwitcher`) jest na Nauce i Ścieżce. Po wejściu w tryb nauki (lista talii, fiszki, pary, lekcja) pierwsza linia to tytuł + „Wróć”. Arkusz kursów: najpierw „Rozpoczęte” (bieżący + z postępem: `startedCourses` z `/api/users/me`), potem „Pozostałe kursy”. |
| **Bez technicznych etykiet** | „Kontener 1” + częstotliwość („każdy przebieg”, „co 2. przebieg”) zamiast „K1”; krótkie podpowiedzi zamiast opisów. |
| **Oszczędność miejsca** | Brak nagłówka aplikacji; w sesjach nauki tylko pierwsza linia (bez dolnej nawigacji). |
| **Nic ważnego „niechcący”** | Odpinanie talii tylko na rozwiniętej liście; wyrzucenie karty z potwierdzeniem i daleko od przycisków odpowiedzi. |
| **Jedna powłoka** | Każda strona używa `AppShell` (warianty `tabs`, `session`, `bare`); pierwszą linię buduje `PageBar`/`SessionBar` (`components/layout/SessionBar.jsx`). |

## Mapa ekranów

```
Nauka (/c/:kurs)                      ← chip kursu, dolne zakładki
 ├─ karta „Fiszki · <talia>: N kart do nauki”   → fiszki ostatnio używanej talii
 ├─ „Kontynuuj ścieżkę · Lekcja N”              → lekcja
 ├─ kafelki: Fiszki · Pary · Wpisywanie         → lista talii trybu
 ├─ kafelki: Opowieści · Słuchanie (gdy kurs ma opowieści) → lista opowieści (/c/:kurs/stories[?mode=listen])
 │    ├─ czytanie (/stories/:id)  ├─ słuchanie (/stories/:id/listen)
 └─ kafelek Czasowniki → lista (/c/:kurs/verbs) → odmiana (/verbs/:id)
Ścieżka (/c/:kurs/path)               ← chip kursu, działy i lekcje (zygzak)
Lista talii (/c/:kurs/decks?mode=…)   ← „Fiszki|Pary|Wpisywanie” + Wróć
 ├─ fiszki  (/decks/:talia/cards[?box=N])
 ├─ pary    (/decks/:talia/pairs[?box=N])
 ├─ wpisywanie (/decks/:talia/type)
 └─ wyrzucone  (/decks/:talia/excluded)
Logowanie (/login) — bez sesji każda strona prowadzi tutaj (`components/layout/AuthGate.jsx`)
Postęp (/stats) — pasmo nauki z widokiem tygodnia + kilka zdań o aktualnym kursie · Profil (/profile) → Ustawienia (/profile/settings)
```

## Ścieżka

Działy: najpierw lekcje z plików (`course.json` → `path`, dziś tylko angielski), potem **etapy A1…C2** budowane
przez backend z kolektorów z polem `level` (`content/LevelPath.java`): dział „A1 · Podstawy”, „A2 · Rozszerzenie”…,
lekcje = kolejne porcje ok. 8 słów z podgrup kolektora (ID `<talia>~<n>`), opowieści tego poziomu równo w drugiej połowie działu (📖,
otwierają czytanie). Pytania lekcji generowane z jej kart przy każdym otwarciu: pary, wybór tłumaczenia każdego
słowa, wpisywanie (2), słuchanie (1, nagranie karty). Między lekcjami słów równo rozłożone **lekcje zdaniowe**
(„Zdania: Rodzina”, po 10 na A1–B2, ID `zdania-a1-01`; `content/SentenceLessons.java`): 8 zdań tematu = 8 pytań —
wybór tłumaczenia, układanie z kafelków (+2 obce słowa), układanie ze słuchu, wpisywanie (tylko zdania do 6 słów). Po lekcji „Następna lekcja” / „Następna: opowieść”.
Klik odpowiedzi w pytaniu wyboru i słowa w parach odtwarza jego nagranie (`optionAudio`, `pairAudio`).

- **Poziom:** chip po prawej w linii wyboru kursu (np. „A1 ▾”) → arkusz poziomów jak lista kursów (nazwa z działów,
  „ukończone X z Y lekcji”); widać tylko działy wybranego poziomu (`unit.level`; działy z plików mają `level`
  w `course.json`). Kurs bez poziomów (programowanie) — bez chipa, cała ścieżka.
- **Dowolna kolejność:** każda lekcja jest otwarta; ▶ = pierwsza nieukończona w poziomie (podpowiedź).
- **Ostatnia lekcja:** otwarcie lekcji (ze Ścieżki, „Kontynuuj” na Nauce, „Następna lekcja”) zapamiętuje ją i jej
  poziom; wejście na Ścieżkę pokazuje ten poziom i przewija do niej (wyróżniony podpis). Zapis: `state/pathView.js`,
  na koncie razem z ustawieniami (`path` w dokumencie preferencji).

## Lista talii

- Na wierzchu **talie przypięte** — z licznikami („do nauki”, „nowe”, „wyrzucone”) i kafelkami kontenerów
  (Fiszki i Pary pokazują wspólne kontenery, Wpisywanie — własne). **Bez pinezek.**
- **Kolektory** (★, zielona obwódka, „30 talii · 948 słów”) to talie zbiorcze z kilku talii — np. „Podstawy”,
  „Rozszerzenie”. Są na początku listy i **domyślnie przypięte** (kurs bez kolektorów: pierwsza talia).
  Przypięcia są wspólne dla wszystkich trybów.
- „**Wszystkie talie (N) ▾**” rozwija pełną listę; tylko tam jest pinezka (przypnij / odepnij,
  przypięte podświetlone). Gdy nic nie jest przypięte, lista jest otwarta z podpowiedzią.
- Dotknięcie talii → nauka w przebiegu; dotknięcie kafelka kontenera → ten kontener od początku. W nauce złota
  ramka pokazuje kontener bieżącej karty (w przebiegu zmienia się razem z kartami).
- Kod: `pages/DecksPage.jsx`, przypięcia `state/pins.js`.

## Fiszki

- Pierwsza linia: nazwa talii, „zostało N”, „Wróć”. Pod nią **4 kafelki kontenerów** (nazwa, liczba kart,
  częstotliwość). Kafelki w bieżącym przebiegu mają zieloną obwódkę; dotknięcie kafelka = nauka tego
  kontenera od początku (adres `?box=N`, bez nowego wpisu w historii), ponowne — powrót do przebiegu.
- **Karta:** dotknięcie odwraca (etykieta języka strony, np. „hiszpański”), przesunięcie w bok jak w Tinderze
  (karta podąża za palcem, obraca się, stempel ZNAM / NIE ZNAM, odlatuje po przekroczeniu progu);
  pod spodem widać następną kartę. Przycisk ▶ odtwarza nagranie strony (nie odwraca karty).
- Przyciski **← Nie znam / Znam →**, klawiatura: ←/→ odpowiedź, spacja/↑/↓ odwrócenie.
- „Wyrzuć z nauki…” — z potwierdzeniem w arkuszu od dołu.
- Koniec przebiegu: podsumowanie (znam / nie znam / wyrzucone) i „Następny przebieg”.
- Kod: `pages/Flashcards.jsx`, `hooks/useDeckSession.js`, `components/flashcards/SwipeCard.jsx`, `BoxButtons.jsx`.

## Pary

- Zestaw 5 par, przyciski **stałej wielkości**; długi tekst zmniejsza czcionkę (16 → 10 px, maks. 2 linie),
  żeby zmieścić się w całości (`components/quiz/FitText.jsx`).
- Klik zaznacza słowo (niebieski), ponowny klik odznacza, klik innego w tej samej kolumnie przenosi
  zaznaczenie; można zaczynać od dowolnej kolumny.
- **Dźwięk:** klik słowa (zaznaczenie) odtwarza jego nagranie (`pairAudio`, z nagrań kart); słowo bez nagrania
  (np. polski przód) — cisza. Tak samo w parach lekcji ścieżki.
- Poprawna para → zielona, zablokowana. **Błędna para** → oba słowa na ~0,65 s czerwone z drgnięciem,
  potem same się odznaczają (kliknięcia w tym czasie są ignorowane).
- **Bez „Sprawdź”:** po ostatniej parze od razu doping i aktywne „Dalej”. „Dalej” jest widoczne cały czas;
  kliknięte wcześniej pokazuje na chwilę „Dopasuj wszystkie pary, zanim przejdziesz dalej”.
- Wyniki par przesuwają karty w kontenerach ([fiszki.md](fiszki.md#ćwiczenia-z-talii)).
- Kod: `components/quiz/MatchingPairs.jsx`, `QuizView.jsx`, `pages/Practice.jsx`.

## Lekcje i wpisywanie

- Wspólny przebieg quizu (`components/quiz/QuizView.jsx`, `hooks/useQuiz.js`): błędne pytania wracają
  na koniec kolejki, wynik liczony z pierwszego podejścia.
- Komunikat po odpowiedzi jest **tuż nad przyciskiem „Dalej”** (dół ekranu), nie pod treścią zadania.
- Poprawna odpowiedź → losowy doping z 12 (bez powtórzenia dwa razy z rzędu), lista w
  `components/quiz/cheers.js`. Błędna → „Źle. Poprawna to: …”.
- Wpisywanie: 10 kart z przebiegu własnych kontenerów (albo z wybranego kontenera); wynik pierwszego podejścia
  przesuwa kartę (dobrze → wyżej, źle → kontener 1). Postęp ma osobny wiersz na ekranie Postęp.
  „Wyrzuć z nauki…” pod polem odpowiedzi (arkusz z potwierdzeniem) — tylko z Wpisywania; link „Wyrzucone”
  na liście talii Wpisywania prowadzi do listy z przywracaniem.
- Wpisywanie porównuje bez wielkości liter, nadmiarowych spacji i końcowej interpunkcji;
  „a / b” w tłumaczeniu = kilka poprawnych odpowiedzi.

## Opowieści i Słuchanie

- **Lista:** w pierwszej linii, przed „Wróć”, przycisk „Poziomy” (`LevelFilter`): „Zaznacz / Odznacz wszystkie” i poziomy
  do włączania — widać opowieści zaznaczonych poziomów. Wybór jest wspólny dla Opowieści i Słuchania, osobny dla kursu,
  zapisany na koncie (`mojelingo_path`: `hiddenStoryLevels`). Ukończone pozycje są wypełnione zielenią.
- **Opowieść:** jeden ciągły tekst; zdania odsłaniają się po kolei (pierwsze czytane po wejściu, „Dalej” odsłania
  i czyta następne). Na końcu każdego zdania kwadratowe przyciski: ▶ (czyta zdanie) i tłumaczenie (całe zdanie
  w dymku); trzymają się razem, ale mogą przejść do nowej linii bez ostatniego słowa. Dotknięcie słowa → dymek z tłumaczeniem + nagranie słowa (🔊 w dymku powtarza); dotknięcie poza dymkiem
  go zwija. Pasek przy dolnej krawędzi jest zawsze widoczny (`AppShell footer`), przewija się tylko tekst:
  „Przeczytaj całość” / „Zatrzymaj” i „Dalej”, a po ostatnim zdaniu „Ukończ” (zapisuje przesłuchanie, ✓ na liście).
  Kod: `pages/StoryReader.jsx`.
- **Słuchanie:** po wejściu gra zdanie; „🔊 Odtwórz”, „🐢 Wolniej”; kafelki słów (użyty zostaje jako blady ślad,
  dotknięcie ułożonego zwraca go); po „Sprawdź” pod wynikiem tłumaczenie zdania. Kod: `pages/StoryListening.jsx`, `components/quiz/SentenceTiles.jsx`.
- Dźwięk: nagranie z `tools/tts.js`, a bez nagrania synteza mowy przeglądarki (`utils/speech.js`).

## Czasowniki

- Kafelek na Nauce, gdy kurs ma czasowniki (`verbCount`). **Lista** (`pages/VerbsPage.jsx`): poziom, bezokolicznik, tłumaczenie;
  przycisk „Poziomy” jak w Opowieściach (osobny wybór: `hiddenVerbLevels`, na początku tylko najłatwiejszy poziom).
  Po powrocie z czasownika lista jest przewinięta do niego.
- **Odmiana** (`components/verbs/VerbView.jsx`): jeden czas na ekranie: nazwa, osoby z odpowiednikiem w języku źródłowym
  (dotknięcie wiersza odtwarza formę), pod spodem ramka z przykładami (dymki słów, odtwarzanie, tłumaczenie): jedno zdanie na
  stronę, najwyżej 3, przełącznik „‹ 1 z 3 ›” w ramce zmienia tylko jej treść, a wysokość ramki jest stała. Strzałki przy dolnej krawędzi z nazwą
  sąsiedniego czasu: w lewo czasy przeszłe, w prawo „teraz” (EN, ES), przyszłe, przypuszczający i łączący (ES, FR).
- **Z opowieści:** dymek czasownika ma przycisk „Odmiana” (pole `verb` słowniczka). Otwiera ten sam widok jako warstwę nad
  opowieścią, w pierwszym czasie, do którego pasuje forma (`components/verbs/verbForms.js`), z zaznaczonym wierszem.
  Warstwa jest wpisem historii, więc „Wróć” i przycisk wstecz telefonu wracają do opowieści w tym samym miejscu.
- Dane i nagrania: [narzedzia/czasowniki.md](narzedzia/czasowniki.md).

## Uwagi i zgłoszenia błędów

- **Robak w dymku słowa** (`components/story/WordBubble.jsx`, opowieści i przykłady czasowników): zła wymowa na dwa kliknięcia,
  robak pyta „Zgłosić złą wymowę?”, dopiero „Zgłoś” wysyła.

- **Robak** (`components/report/ReportButton.jsx`): przy pasku postępu w lekcjach, fiszkach, parach, wpisywaniu
  i Słuchaniu, w opowieści w pierwszej linii przed „Wróć”. Arkusz: „Błąd interfejsu”, „Błąd wymowy”, „Literówka”,
  „Inny błąd” + opis do 100 znaków (wymagany tylko przy „Inny błąd”). Przy otwartym arkuszu ekran nie reaguje na klawisze.
- **Miejsce zgłoszenia** zbiera `components/report/place.js`: ekran i tytuł, adres, kurs, numer i treść zadania
  (z adresami nagrań), odpowiedź użytkownika, wersja aplikacji (`__APP_VERSION__` z `vite.config.js`), rozmiar ekranu,
  przeglądarka; konto i datę dopisuje serwer. Nowy ekran nauki: dodaj `ReportButton` z `where`.
- Profil › „Podziel się uwagami” (`pages/FeedbackPage.jsx`): jedna notatka na konto do 400 znaków, którą można zmieniać,
  i lista własnych zgłoszeń (można usunąć). Po „Załatwione” właściciela użytkownik pisze nową notatkę.
- Profil › „Zgłoszenia” (tylko właściciel, `pages/ReportsPage.jsx`): wszystkie uwagi i zgłoszenia, „Szczegóły”,
  „Załatwione”, „Odrzuć” (niesłuszne, obniża limit konta), „Usuń”, „Kopiuj wszystkie jako tekst”.
  Limity i naprawa: [narzedzia/zgloszenia.md](narzedzia/zgloszenia.md).

## Logowanie

- `/login`: „Zaloguj się” albo „Załóż konto” (link pod przyciskiem). Gdy istnieje konto sprzed logowania (demo),
  ekran startuje od zakładania konta z zaznaczonym „Przejmij dotychczasowe postępy” — konto przejmuje dane
  i zostaje właścicielem. Błędy z serwera pokazywane pod polami.
- **Kody zaproszeń:** gdy właściciel włączy „Nowe konta tylko z kodem zaproszenia”, formularz zakładania konta ma pole
  „Kod zaproszenia” (`status.inviteRequired`). Kod jest jednorazowy (`XXXX-XXXX-XXXX`, wielkość liter, spacje i minusy
  bez znaczenia) i zużywa się razem z założeniem konta. Nie dotyczy pierwszego konta czystej instalacji ani przejęcia
  konta demo. Po 5 złych kodach z jednego adresu — minuta blokady.
- Profil › „Kody zaproszeń” (tylko właściciel, `pages/InvitesPage.jsx`): przełącznik wymogu kodu (domyślnie włączony),
  generator (ile, ważność w dniach — puste = bez terminu, notatka „dla kogo”), nowe kody widoczne **tylko raz** (Kopiuj),
  lista kodów (początek kodu, status: aktywny / wykorzystany przez… / wygasł / unieważniony) i „Unieważnij”.
- Sesja trwa 30 dni; wygasła sesja (401) przenosi na `/login`. „Wyloguj” w Profilu.
- Profil › „Zmiana hasła” (`pages/PasswordPage.jsx`, `PUT /api/users/me/password`): obecne hasło + nowe dwa razy; pozostałe
  urządzenia konta są wylogowywane, po 5 złych próbach minuta blokady.
- Profil › „Aplikacja na pulpicie”: instalacja PWA (ikona na pulpicie / ekranie głównym, okno bez paska adresu) —
  przycisk w Chrome/Edge/Brave na Androidzie i Windows, instrukcja dla iOS; wymaga HTTPS albo localhost;
  na serwerze z własnym certyfikatem (`Caddyfile.lan`) także „Pobierz certyfikat” i „Otwórz HTTPS” (`LanCertificate.jsx`)
  (`components/layout/InstallApp.jsx`, `state/install.js`, `public/manifest.webmanifest`, `public/sw.js`, ikony: `tools/icons.ps1`).
- Kod: `pages/Login.jsx`, `api/authApi.js`, `api/client.js` (CSRF i przekierowanie na 401).

## Postęp

**Pasmo nauki** (wszystkie kursy razem, `components/stats/StreakCard.jsx`): dni z rzędu, bieżący tydzień (✓ nauka,
❄️ dzień uratowany) i zamrożenia. Dzień zalicza ukończona lekcja, opowieść, słuchanie albo 10 odpowiedzi na kartach.
Co 7 dni pasma jedno zamrożenie (najwyżej 2 w zapasie); opuszczony dzień zużywa je sam, bez zamrożenia pasmo spada do 0.
Dziś bez nauki jeszcze niczego nie psuje. Reset kursu nie zmienia pasma; wczytanie kopii postępu z pliku nie zalicza dnia.
Reguły i liczby: `gamification/StreakCalculator`, `StreakService.MIN_CARDS`.

Tylko aktualny kurs (ostatnio wybrany na Nauce/Ścieżce), kilka zdań: umiesz (kontener 4 Fiszek), potrafisz
wpisać (kontener 4 Wpisywania), w trakcie nauki (kontenery 1–3), nowe, przesłuchane opowieści, lekcje ścieżki.
Słowa liczone z podgrup (kolektory to te same karty). Kod: `pages/Stats.jsx`.

## Ustawienia (Profil › Ustawienia)

| Ustawienie | Domyślnie | Działanie |
|---|---|---|
| Ścieżka: typy zadań | wszystkie | które typy zadań pojawiają się w lekcjach |
| Maksimum kontenera 1 | 20 (1–100) | do ilu kart kontener 1 jest dopełniany nowymi na starcie przebiegu; − / + co 5 albo wpisanie wartości |
| Następna karta pokazuje stronę, którą oglądałeś | wył. | po odpowiedzi kolejna karta nie wraca do przodu |
| Dźwięki | włączone | włączone / „Wycisz dźwięki w lekcjach ze ścieżki” (lekcje bez zadań ze słuchu i dźwięków; reszta aplikacji gra, także opowieści ze ścieżki) / „Wycisz wszystkie dźwięki”. Dotyczy dźwięków po kliknięciu (kafelki, pary, odpowiedzi, słowa opowieści) i automatycznych; przyciski 🔊 i ▶ oraz tryb Słuchanie działają zawsze |
| Odtwarzaj nagranie po odwróceniu karty | wł. | automatycznie gra nagranie języka nauki |
| Dane: Eksport / Import / Reset postępu kursu | — | plik JSON z postępem lekcji i ustawieniami; reset z potwierdzeniem — tylko bieżący kurs (wybrany na Nauce/Ścieżce): lekcje, opowieści, fiszki, pary, wpisywanie, wyrzucone karty |

## Ustawienia na koncie i kopia w przeglądarce

Ustawienia i przypięte talie są **na koncie** (tabela `user_preferences`, `GET/PUT /api/users/me/preferences`,
dokument `{settings, pins}`). Ekrany czytają je synchronicznie z `localStorage`, który jest kopią konta
(`state/preferences.js`): po zalogowaniu `AuthGate` pobiera ustawienia konta do przeglądarki (konto bez ustawień
dostaje kopię z przeglądarki — tylko jej właściciela, klucz `mojelingo_prefs_user`; dane innego konta są czyszczone),
a każda zmiana ustawień lub przypięć wysyła całość na konto (z opóźnieniem ~0,6 s).

| Klucz | Zawartość |
|---|---|
| `mojelingo_settings` | ustawienia (wersja 5; starsze wersje migrowane w `state/settings.js`) |
| `mojelingo_pinned_decks_v3` | przypięte talie `{kurs: [id talii]}`; starsze klucze (`_v2`, bez wersji) są migrowane z dopisanymi kolektorami |
| `mojelingo_last_course` | ostatni kurs (rezerwa, gdy serwer nie odpowie) |
| `mojelingo_prefs_user` | czyje ustawienia są w kopii (nazwa konta) |
| `mojelingo_path` | Ścieżka: wybrany poziom i ostatnia lekcja `{kurs: {level, last}}` (kopia konta) |

Postęp nauki (kontenery, przebiegi, lekcje) i ostatni kurs są w bazie na serwerze.

## Wygląd

- Kolory jako zmienne CSS w `index.css` (`:root`): zieleń marki `--primary`, błąd `--error`,
  ostrzeżenie/podpowiedź `--warn`, zaznaczenie w parach `--select` (niebieski).
- Kafelki kontenerów: im wyższy kontener, tym mocniejsza zieleń tła.
- Kolumna aplikacji max 400 px; na telefonie cały ekran, na większym ekranie karta na środku.
- Ikony liniowe SVG (`components/layout/icons.jsx`, dolna nawigacja) zamiast znaków tekstowych.
- Po zmianach we frontendzie w trybie dev: restart kontenera `frontend` ([uruchamianie.md](uruchamianie.md)).
