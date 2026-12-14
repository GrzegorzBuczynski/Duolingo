# Wymagania właściciela

> **W skrócie:** Co aplikacja ma robić i czego nie wolno zepsuć — ustalenia właściciela w jednym miejscu, z datą ostatniej
> zmiany działu. Jak to jest zrobione, opisują dokumenty tematyczne (linki). Nowe ustalenie dopisujemy tutaj od razu,
> razem ze zmianą w kodzie; zmienione — poprawiamy w miejscu, bez historii. Lista zadań do zrobienia: `ToDo` (poza gitem).

## Cel i skala (2026-12-13)

- Nauka języków: ścieżka lekcji, fiszki, pary, wpisywanie, opowieści, słuchanie; kurs = dowolna para języków.
- Dziś kilka osób w sieci domowej, docelowo 1000+ użytkowników; możliwa komercjalizacja, więc **słowniki, głosy i teksty
  tylko z licencją pozwalającą na użytek komercyjny** (strona Profil › Źródła i licencje).
- Serwer na Raspberry Pi 5, start razem z systemem, bez pulpitu; później VPS ([wdrozenie.md](wdrozenie.md)).

## Interfejs ([interfejs.md](interfejs.md))

- „Wróć” w pierwszej linii po prawej i zawsze do poprzedniego ekranu; jeden przycisk „Wróć” na ekranie.
- Bez technicznych etykiet i długich opisów; oszczędność miejsca, żadnego zbędnego przewijania.
- Wybór kursu: rozpoczęte na górze, potem pozostałe. Postęp tylko dla aktualnego kursu, kilkoma zdaniami.
- Aplikacja jako ikona na pulpicie (Android, Windows, iOS), okno bez paska adresu; certyfikat do pobrania obok instalacji.

## Fiszki, pary, wpisywanie ([fiszki.md](fiszki.md))

- 4 kontenery liczone przebiegami, nie datami; kontener 1 ma maksimum ustawiane przez użytkownika.
- Wpisywanie ma własny postęp, fiszki i pary — wspólny.
- Złota, grubsza ramka na kontenerze bieżącej karty: od wejścia i przy każdej zmianie kontenera.
- Pary bez „Sprawdź”; wszystkie talie i kontenery da się wybrać; wyrzucanie słowa tylko z potwierdzeniem.

## Ścieżka i lekcje ([interfejs.md](interfejs.md#ścieżka))

- Etapy A1…C2; przycisk poziomu pokazuje lekcje jednego poziomu; lekcje w dowolnej kolejności; wejście przewija do ostatniej.
- Zadania ze słuchu (lekcje i Słuchanie): po „Sprawdź” widać tłumaczenie na język źródłowy.
- Po lekcji „Następna lekcja”. Kafelki zawsze wymieszane i z dźwiękiem po kliknięciu.
- Dźwięki: włączone / „Wycisz dźwięki w lekcjach ze ścieżki” (wtedy bez zadań ze słuchu) / „Wycisz wszystkie dźwięki”.
  Opowieści grają, dopóki nie wyciszono wszystkiego; przyciski 🔊 i ▶ działają zawsze.

## Opowieści i Słuchanie ([interfejs.md](interfejs.md#opowieści-i-słuchanie))

- Tekst 20 px, przyciski 32 px. Przyciski zdania nie ciągną za sobą ostatniego słowa do nowej linii (tekst ma być zwarty).
- Jeden ciągły tekst, przyciski ▶ i tłumaczenie na końcu zdań; „Dalej” odsłania i **od razu czyta** następne zdanie;
  dolny pasek zawsze widoczny.
- Klik słowa = dymek z tłumaczeniem i dźwięk słowa; 🔊 w dymku powtarza.
- Na ścieżce opowieści poziomu są rozłożone równo w drugiej połowie działu (nie jednym blokiem na końcu).
- Ukończone opowieści wypełnione kolorem jak węzły ścieżki. Poziom przy tytule, od najłatwiejszych.
- Przycisk „Poziomy” między tytułem a „Wróć”: „Zaznacz / Odznacz wszystkie” i poziomy, z których widać opowieści.
- Słuchanie: układanie usłyszanego zdania z kafelków, wersja wolna, na końcu „Następna lekcja”.

## Czasowniki (2026-12-14)

- Osobny kafelek na Nauce: lista czasowników z wyborem poziomów jak w Opowieściach.
- Widok czasownika: odmiana przez osoby w jednym czasie, obok odpowiednik w języku źródłowym, przykłady użycia na osobnej
  zakładce: w każdym czasie przyciski „Odmiana” i „Przykłady” (razem nie mieszczą się na telefonie).
- Dymek czasownika w przykładach pokazuje bezokolicznik („play” → „grać”), a nie przypadkową formę osobową („grają”).
  Start od czasu teraźniejszego; strzałki przy dolnej krawędzi: w lewo kolejne czasy przeszłe, w prawo przyszłe, potem tryb
  przypuszczający i łączący.
- W przykładach klik słowa = dymek z tłumaczeniem i dźwięk słowa.
- W opowieściach dymek czasownika ma obok 🔊 przycisk odmiany. Otwiera ten sam widok w czasie, do którego pasuje kliknięta
  forma (pierwszy pasujący; zdania nie analizujemy). „Wróć” wraca w to samo miejsce opowieści, z zachowanym postępem czytania.
- Dymek słowa we wszystkich trybach ma robaka do zgłoszenia złej wymowy, co najmniej na dwa kliknięcia (bez przypadkowych zgłoszeń).
- Dane (formy, zdania, tłumaczenia) zleca się przez `delegate`, programy je sprawdzają i składają. Najpierw A1 do oceny
  właściciela, potem pozostałe poziomy.

## Treść: słowa ([narzedzia/datasety.md](narzedzia/datasety.md))

- Poziomy CEFR A1–B2 (C1/C2 odłożone), ok. 1000 słów na zestaw; nadmiar B1 → B1.1, B2 → B2.1, B2.2.
- Angielskie czasowniki na kartach z „to” (`to be`, `to book`); wyjątek: czasowniki modalne (`can`). Wpisywanie zalicza też bez „to”.
- Duplikat = identyczna cała karta, nie samo słowo. ID słów i kart nigdy się nie zmieniają (postęp użytkowników).

## Treść: opowieści z puli słów ([narzedzia/zlecenia.md](narzedzia/zlecenia.md#e-opowieści-z-puli-słów-automat))

- Powstają z losowych słów poziomu, których jeszcze nie było w opowieściach; model wybiera z puli te, które pasują do historii:

  | Poziom | Pula słów | Minimum użytych | Zdań |
  |---|---|---|---|
  | A1 | 20 | 5 | 8–10 |
  | A2 | 40 | 8 | 11–14 |
  | B1 | 60 | 10 | 15–18 |
  | B2 | 80 | 15 | 20–25 |

- Im wyższy poziom, tym dłuższe opowieści.
- Lista śledząca podaje dla każdego słowa, w ilu różnych opowieściach wystąpiło (score), osobno dla angielskiego, hiszpańskiego
  i francuskiego. Cel: najpierw każde słowo w min. 1 opowieści, potem w 2, **najwyżej w 3**.
- Cel jest osiągnięty, gdy ma go **80% słów poziomu**. Pozostałe 20% (rzadkie słowa, część liczebników) może zostać bez
  opowieści; które to słowa, decyduje trudność ułożenia z nich historii, a nie lista z góry.
- Historię piszemy raz i **tłumaczymy** na pozostałe języki nauki, a nie wymyślamy osobno w każdym.
- Zlecenia w małych porcjach (2–3 na język i poziom), żeby każde losowanie korzystało ze świeżo policzonych słów.
- Losowanie, wysyłkę, zliczanie i zapis robią programy; agent czyta raporty i próbki, nie całe pliki. Gdy z puli nie da się
  ułożyć historii, model odpowiada ustalonym hasłem, a program losuje nową pulę.
- Model dostaje **pełną instrukcję i pełny poziom rozumowania** — nie skracamy ich dla oszczędności tokenów.
  Wyjątek: zlecenia **czasowników** (`tools/verbs.js`) idą od 2026-12-14 z rozumowaniem `low` (szybciej); instrukcje bez skracania.

## Dźwięk ([narzedzia/opowiesci.md](narzedzia/opowiesci.md))

- Tylko własne nagrania z lokalnego generatora Piper, dla wszystkich kart, zdań i słów. Nagranie musi brzmieć jak słowo
  („she” nie może brzmieć jak „he”).

## Konta i bezpieczeństwo ([projekt.md](projekt.md))

- Rejestracja za jednorazowym kodem od właściciela; zmiana hasła; reset postępu tylko bieżącego kursu.
- Ustawienia i wybory użytkownika zapisane na koncie, nie w przeglądarce.
- Pasmo nauki z tygodniem i zamrożeniami jak w Duolingo.
- Uwagi użytkowników: w Profilu pole do 400 znaków na osobę. Na ekranach nauki przycisk z robakiem: błąd interfejsu, błąd
  wymowy, literówka albo własny tekst do 100 znaków; zgłoszenie trafia do uwag tej osoby i samo zapisuje miejsce
  (kurs, lekcja, zadanie, nagranie, ekran, wersja). Właściciel widzi wszystkie w Profil › Zgłoszenia.
- Zgłoszenia mają stały bufor i limit dzienny, żeby nikt nie zasypał nas słowami do naprawy: 30 czekających na konto, 1000 łącznie,
  10 na dobę (30 dla kont zgłaszających celnie, 2 dla kont z przewagą odrzuconych). Ten sam błąd z jednego konta liczy się raz.
- Zgłoszenia zbiera i naprawia workflow ([narzedzia/zgloszenia.md](narzedzia/zgloszenia.md)); poprawki robi się dla kont, które tej funkcji nie nadużywają.
- Narzędzie `delegate` zapisuje tylko wewnątrz repozytorium; nie wysyłamy kluczy ani plików `.env`.

## Zaplanowane

- Słowa i opowieści C1/C2.
