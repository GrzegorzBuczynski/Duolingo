# Instalacja MojeLingo na telefonie i komputerze

> **W skrócie:** w domowej sieci otwórz `http://mojelingo.local/` → Profil → „Pobierz certyfikat”, zainstaluj go
> w ustawieniach urządzenia, potem „Otwórz HTTPS”, zaloguj się i „Zainstaluj aplikację”. Certyfikat wgrywa się raz.

Urządzenie musi być w tej samej sieci Wi‑Fi co Raspberry Pi. Samo korzystanie z aplikacji w przeglądarce nie wymaga
certyfikatu: wystarczy `http://mojelingo.local/`. Certyfikat jest potrzebny tylko do ikony na ekranie głównym.

## Android (Chrome)

1. Otwórz `http://mojelingo.local/` i zaloguj się. Gdy adres nie działa, użyj `http://192.168.1.5/`.
2. Profil → „Aplikacja na pulpicie” → **Pobierz certyfikat**. Zapisze się plik `mojelingo-ca.crt`.
3. Otwórz ustawienia telefonu i wyszukaj **certyfikat CA**. Zwykle jest to: Zabezpieczenia → Szyfrowanie i dane
   logowania → Zainstaluj certyfikat → Certyfikat CA. Nazwy różnią się między telefonami.
4. Potwierdź ostrzeżenie („Zainstaluj mimo to”), podaj PIN i wskaż pobrany plik. Instalacja działa tylko z ustawień,
   nie po dotknięciu samego pliku.
5. Wróć do aplikacji i wybierz **Otwórz HTTPS**. Adres zaczyna się teraz od `https://`. Zaloguj się ponownie.
6. Profil → **Zainstaluj aplikację**. Jeśli przycisku nie ma: menu Chrome (⋮) → „Dodaj do ekranu głównego”.

## iPhone, iPad (Safari)

1. Otwórz `http://mojelingo.local/` w Safari → Profil → **Pobierz certyfikat** → Pozwól.
2. Ustawienia → „Pobrany profil” → Zainstaluj.
3. Ustawienia → Ogólne → To urządzenie → Ustawienia zaufania certyfikatów → włącz „MojeLingo (siec lokalna)”.
4. Otwórz `https://mojelingo.local/`, zaloguj się, potem Udostępnij → **Do ekranu początkowego**.

## Windows (Chrome, Edge)

1. Pobierz certyfikat jak wyżej i kliknij go dwukrotnie → Zainstaluj certyfikat → Bieżący użytkownik.
2. „Umieść wszystkie certyfikaty w następującym magazynie” → **Zaufane główne urzędy certyfikacji** → Zakończ.
3. Uruchom przeglądarkę ponownie, otwórz `https://mojelingo.local/` → Profil → **Zainstaluj aplikację**.

## Gdy coś nie działa

| Objaw | Co zrobić |
|---|---|
| „Połączenie nie jest prywatne” po „Otwórz HTTPS” | certyfikat nie jest zainstalowany (albo na iPhonie nie włączono zaufania) — wróć do instalacji certyfikatu |
| `mojelingo.local` się nie otwiera | starszy Android może nie znać nazw `.local` — użyj adresu IP: `http://192.168.1.5/`, `https://192.168.1.5/` |
| żaden adres nie działa | sprawdź, czy telefon jest w domowym Wi‑Fi (nie w sieci gości ani przez dane komórkowe) i czy RPi jest włączone |
| nie ma przycisku „Zainstaluj aplikację” | adres musi zaczynać się od `https://`; spróbuj z menu przeglądarki |
| brak dźwięku | głośność **multimediów** w telefonie; w aplikacji Profil → Ustawienia → Dźwięki |

## Czy to bezpieczne

Android pokazuje ogólne ostrzeżenie o możliwości monitorowania sieci. Ten certyfikat jest ograniczony do
`mojelingo.local` i `192.168.1.5`, a klucz, którym go podpisano, skasowano po wystawieniu, więc nie da się nim podrobić
innych stron. Certyfikat serwera wygasa w marcu 2029. Po odnowieniu trzeba pobrać i zainstalować nowy. Aby usunąć stary:
ustawienia telefonu → Zaufane dane uwierzytelniające (zakładka Użytkownik).

Wystawienie certyfikatu na serwerze: [wdrozenie.md](wdrozenie.md#https-w-sieci-lokalnej-potrzebne-do-instalacji-aplikacji-na-telefonie--pwa).
