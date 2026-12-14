# Dokumentacja MojeLingo — spis (poziom 1)

Dokumentacja jest wielopoziomowa, żeby czytać tylko to, co potrzebne:

1. **[`AGENTS.md`](../AGENTS.md)** — poziom 0: projekt w 5 liniach, stan, twarde zasady, mapa dokumentów.
2. **Ten plik** — poziom 1: co jest w którym dokumencie i kiedy go czytać.
3. **Dokumenty tematyczne** — poziom 2: każdy zaczyna się od bloku „W skrócie”; często wystarczy on sam.

| Dokument | Zawartość | Czytaj, gdy… |
|---|---|---|
| [wymagania.md](wymagania.md) | **ustalenia właściciela**: co aplikacja ma robić, liczby i zasady, plany | zaczynasz zmianę albo właściciel coś ustalił (dopisz tu) |
| [wdrozenie.md](wdrozenie.md) | produkcja na Raspberry Pi 5 i VPS: Docker, usługa systemd, HTTPS (Caddy), kopie, przeniesienie danych | stawiasz lub aktualizujesz serwer |
| [instalacja-na-telefonie.md](instalacja-na-telefonie.md) | dla użytkownika: certyfikat i ikona aplikacji na Androidzie, iPhonie i Windows, typowe kłopoty | instalujesz aplikację na urządzeniu |
| [uruchamianie.md](uruchamianie.md) | tryby dev/prod, restarty, baza i kopie, typowe problemy, diagnostyka, testy (też Playwright) | uruchamiasz, coś „nie działa”, testujesz |
| [zasady-kodu.md](zasady-kodu.md) | reguły frontendu i backendu, identyfikatory, lekcje z pracy agentów, git | zmieniasz strukturę kodu, dodajesz stronę/encję/endpoint |
| [interfejs.md](interfejs.md) | ekrany, nawigacja, lista talii, fiszki, pary, lekcje, ustawienia, klucze `localStorage`, wygląd | zmieniasz UI albo pytanie brzmi „jak działa ekran X” |
| [fiszki.md](fiszki.md) | kontenery i przebiegi, pary i wpisywanie wobec kontenerów, kod, API fiszek | zmieniasz logikę nauki lub API `/api/flashcards` |
| [projekt.md](projekt.md) | cel, architektura, trasy, pakiety, treść, API ogólne, decyzje, plan, ograniczenia | planujesz kolejny etap albo zmieniasz architekturę |
| [narzedzia/README.md](narzedzia/README.md) | przegląd CLI, wymagania, gdzie leżą dane | pierwszy raz używasz narzędzi |
| [narzedzia/slownictwo.md](narzedzia/slownictwo.md) | tabela pojęć, `vocab.js`, poprawki tłumaczeń, nowa para języków, nowy zestaw | zmieniasz słownictwo lub kursy językowe |
| [narzedzia/talie.md](narzedzia/talie.md) | talie z plików JSON, `decks.js` | zmieniasz angielskie talie z plików (`english/decks/wiecej/`) |
| [narzedzia/opowiesci.md](narzedzia/opowiesci.md) | format opowieści, słowniczek, nagrania `tts.js` (głosy Piper, wolne tempo) | dodajesz opowieść albo nagrania |
| [narzedzia/zlecenia.md](narzedzia/zlecenia.md) | zlecenia treści przez `delegate`: automat opowieści z puli słów (`stories_auto.js`, lista śledząca), lekcje, słownictwo | zlecasz generowanie treści |
| [narzedzia/czasowniki.md](narzedzia/czasowniki.md) | tryb Czasowniki: skąd formy, zdania i nagrania, kolejność poleceń `verbs.js` | dodajesz czasowniki albo poprawiasz odmianę |
| [narzedzia/zgloszenia.md](narzedzia/zgloszenia.md) | limity zgłoszeń, zaufanie kont, naprawa wymowy i literówek (`reports.js`) | rozpatrujesz zgłoszenia użytkowników |
| [tracker.md](tracker.md) | **generowany** (`node tools/course.js tracker`): co i ile ma każdy kurs — słowa i opowieści na poziom, nagrania, braki do zlecenia | planujesz lub zlecasz nową treść |
| [narzedzia/datasety.md](narzedzia/datasety.md) | model treści (pojęcie → podgrupa → kolektor), zasady bez duplikatów, `course.js`, przepisy | dodajesz słowa, kategorie, kolektory albo scalasz duplikaty |
| [archiwum/](archiwum/) | stare notatki robocze | raczej nigdy |

## Najczęstsze zadania

| Chcę… | Zobacz |
|---|---|
| uruchomić aplikację | [uruchamianie.md](uruchamianie.md#tryb-dev) |
| sprawdzić zmianę w przeglądarce | [uruchamianie.md](uruchamianie.md#testy-ui-w-przeglądarce-playwright-w-kontenerze) |
| dodać nowy ekran | [zasady-kodu.md](zasady-kodu.md#frontend-learning-appfrontendsrc) → [interfejs.md](interfejs.md#zasady-obowiązują-w-każdym-nowym-ekranie) |
| dodać kolumnę w bazie | [zasady-kodu.md](zasady-kodu.md#backend-learning-appbackendsrcmainjavacommojelingo) (Flyway) |
| nagrać karty / opowieści, zmienić głos | [narzedzia/opowiesci.md](narzedzia/opowiesci.md) |
| dodać kurs „X z języka Y” | [narzedzia/slownictwo.md](narzedzia/slownictwo.md#nowa-para-języków) |
| poprawić tłumaczenie słowa | [narzedzia/slownictwo.md](narzedzia/slownictwo.md#poprawki-tłumaczeń) |
| dodać słowa / kategorię / kolektor | [narzedzia/datasety.md](narzedzia/datasety.md#przepisy) |
| zrobić kopię bazy | [uruchamianie.md](uruchamianie.md#kopie-bazy) |
