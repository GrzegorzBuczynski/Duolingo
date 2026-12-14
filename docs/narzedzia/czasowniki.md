# Czasowniki: odmiana, przykłady, nagrania (`tools/verbs.js`)

> **W skrócie:** Tryb „Czasowniki” powstaje z czasowników tabeli słownictwa (ID = ID pojęcia). Formy proste EN/ES/FR dają
> dane UniMorph, braki, polską odmianę, zdania i tłumaczenia słów pisze `delegate`, a program sprawdza je i składa w czasy.
> Wynik: `content/verbs/`. Dodanie czasownika do tabeli i ponowne uruchomienie poleceń uzupełnia tylko braki.

## Kolejność

```bash
cd learning-app
node tools/verbs.js forms               # formy proste: UniMorph + zlecenia dla braków
node tools/verbs.js polish              # polska odmiana (nd/dk) i cechy: stan, osoby, être
node tools/verbs.js examples A1         # zdania dla każdego czasu, jeden poziom albo wszystkie
node tools/verbs.js review A1           # korekta językowa zdań (drugi przebieg, każdy czasownik raz)
node tools/verbs.js glossary            # tłumaczenia słów z tych zdań (dymki)
node tools/verbs.js stories             # które słowa opowieści są czasownikami (przycisk „Odmiana”)
node tools/verbs.js stories lokalnie    # to samo bez zleceń: opowieściom bez odpowiedzi czasowniki dobiera program
node tools/verbs.js build && node tools/tts.js verbs && node tools/verbs.js check
```

`verbs.js spelling` zbiera słowa nieznane programowi (UniMorph, odmiana, treść kursów), `delegate` ocenia je dwa razy, a zdania z nieistniejącymi
słowami są usuwane; po nim `examples` i `review` (robią tylko braki). Zlecenia czasowników idą z temperaturą 0,3: przy 1,0 model wtrącał obce
znaki i nieistniejące polskie formy (test 2026-12-14; `top_p` i dostawcy fp8 nie pomagały).

`--rownolegle N` ustala liczbę zleceń naraz, `--myslenie minimal|low|medium|high` poziom rozumowania (domyślnie `low`;
zdania z obcymi znakami albo sklejonymi słowami program odrzuca i zleca ponownie). Przerwane polecenie można uruchomić ponownie: zapis następuje po każdej fali.

## Pliki

| Plik | Zawartość |
|---|---|
| `tools/verbs/lista.js`, `poprawki.json` | czasowniki z tabeli rozłożone na części; wyjątki po ID (`null` = pomiń, `"-"` = brak w języku, `formsEn`) |
| `tools/verbs/formy.json`, `polski.json` | formy proste i polska odmiana (źródło, w gicie) |
| `tools/verbs/morph.js`, `formyczasow.js` | składanie czasów, zaimki, elizja, uzgodnienie imiesłowu; szukanie formy w zdaniu |
| `tools/verbs/czasy.js` | kolejność i nazwy czasów w każdym języku |
| `tools/verbs/przyklady.js`, `przyklady.json`, `slowniczek.json` | zdania i dymki |
| `tools/verbs/opowiesci.js`, `opowiesci.json` | słowo opowieści → ID czasownika, przepisywane do pola `verb` słowniczków |
| `tools/verbs/zopowiesci.js` | dodatkowe przykłady z opowieści |
| `tools/verbs/zbuduj.js` | `content/verbs/`: `index.json` (lista), `tenses.json`, `items/<ID>.json` |
| `tools/verbs/polecenia/*.txt` | pełne instrukcje dla modelu |

„Slot” to znaczenie czasu wspólne dla języków (`PAST`: did / hice / ai fait / zrobiłem), dlatego odpowiednik w języku
źródłowym bierze się z tego samego slotu. Formy EN/ES/FR zapisane są jako `zaimek|forma`.

## Kontrola jakości

- Formy i polska odmiana: dwa niezależne zlecenia muszą dać to samo, inaczej pozycja idzie do kolejnej rundy. Do tego reguły
  końcówek i związków między osobami (np. `robi-sz`, `robi-my`, `robi-cie`), które wyłapują powtarzalne pomyłki modelu.
- Zdanie przechodzi tylko wtedy, gdy zawiera formę z tabeli w wymaganym czasie, w każdym języku.
  Potem `review` szuka błędów językowych i nienaturalnych zdań; poprawka, po której brakuje wymaganej formy, jest odrzucana.
- `stories lokalnie`: słowo musi być formą czasownika, a jego tłumaczenie z dymka formą odpowiednika w co najmniej jednym
  kursie; słowa po przedimku odpadają. Na 519 opowieściach ocenionych przez model 98% wspólnych wskazań to ten sam czasownik,
  a ok. 1/5 czasowników zostaje bez przycisku. Odpowiedź delegate ma pierwszeństwo.
- Dalsze przykłady, do 5 na czas (`verbs/zopowiesci.js`, pole `more`): zdania opowieści z tym czasownikiem, tylko gdy czas jest
  jednoznaczny (bez posiłkowych, strony biernej, form wspólnych dla dwóch czasów); mają już tłumaczenie i nagranie, więc są bez kosztu.
- Dymki zdań: gdy słowa nie ma w `slowniczek.json`, `build` bierze najczęstsze tłumaczenie z dymków opowieści.
- `check`: każdy pokazywany czas ma odpowiednik, każde słowo zdania ma dymek, każdy tekst ma nagranie.

UniMorph leży poza gitem w `data/zrodla/unimorph/{eng,spa,fra}` (github.com/unimorph, CC BY-SA 3.0, wpis na stronie Źródła).
