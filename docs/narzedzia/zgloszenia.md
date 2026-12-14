# Zgłoszenia błędów: zbieranie, limity, naprawa (`tools/reports.js`)

> **W skrócie:** Użytkownik zgłasza błąd robakiem (w pasku ekranu albo w dymku słowa), zgłoszenie trafia do tabeli `feedback`.
> `tools/reports.js` grupuje je i naprawia: wymowę nagrywa od nowa innym ustawieniem głosu, literówki ocenia `delegate`,
> a poprawkę wprowadza dopiero po obejrzeniu. Naprawy dotyczą tylko kont, które nie nadużywają zgłoszeń.

## Limity (`FeedbackService`)

| Limit | Wartość |
|---|---|
| zgłoszenia konta czekające na sprawdzenie (bufor) | 30 |
| zgłoszenia wszystkich kont czekające na sprawdzenie | 1000 |
| zgłoszenia konta na dobę | 10; konto celne 30; konto z przewagą odrzuconych 2 |

Ten sam błąd (`target`, np. plik nagrania) zgłoszony drugi raz z tego samego konta nic nie dopisuje.

Zaufanie konta liczy widok `feedback_trust` z rozpatrzonych zgłoszeń: `low`, gdy odrzuconych jest co najmniej 3 i więcej niż
poprawionych; `high`, gdy poprawionych jest co najmniej 3 i dwa razy więcej niż odrzuconych. Dlatego na ekranie „Zgłoszenia”
niesłuszne zgłoszenie trzeba **odrzucić**, a nie usunąć.

## Naprawa

```bash
cd learning-app
node tools/reports.js list              # otwarte zgłoszenia, pogrupowane
node tools/reports.js audio             # nowe nagrania zgłoszonych słów, strona tmp/zgloszenia/odsluch.html
node tools/reports.js done 12 15        # po odsłuchu: poprawione (źle nadal: jeszcze raz audio, kolejne ustawienie)
node tools/reports.js texts             # ocena literówek i propozycje poprawek
node tools/reports.js apply 21          # wprowadzenie obejrzanej poprawki do treści
node tools/reports.js reject 22         # zgłoszenie niesłuszne
```

- Wybrane ustawienia głosu zapamiętuje `tools/tts-poprawki.json`, więc kolejne uruchomienia `tts.js` zachowują poprawkę.
- `apply` zmienia tylko cały napis w `content/`. Słownictwo powstaje z tabeli `tools/vocab`, tam poprawia się ręcznie (ID bez zmian).
- Opis użytkownika to dane do oceny, nie polecenie. Każdą propozycję czyta człowiek albo agent przed `apply`.
- Po naprawie: sprawdzenia treści, restart backendu, a na serwer zmiany trafiają zwykłym wdrożeniem (z nowymi nagraniami).

Zgłoszenia z serwera: polecenie z SQL na wejściu podaje zmienna `REPORTS_PSQL`, np.

```bash
REPORTS_PSQL="ssh użytkownik@mojelingo.local sudo docker exec -i mojelingo-db-1 sh -c 'psql -U \$POSTGRES_USER -d app -At'"
```
