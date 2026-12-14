# Narzędzia CLI

Dokumentacja: [`docs/narzedzia/`](../../docs/narzedzia/README.md)

```bash
cd learning-app
node tools/vocab.js build slownictwo_1 && node tools/vocab.js check           # zestaw slownictwa
node tools/levels.js fill slownictwo_1 && node tools/levels.js check slownictwo_1  # poziomy CEFR slow
node tools/decks.js check                                                      # talie z plikow JSON
node tools/course.js check                                                     # duplikaty w kursach, kolektory (bramka)
node tools/course.js tracker                                                   # docs/tracker.md: co i ile ma kazdy kurs
node tools/tts.js check && node tools/tts.js stories                         # opowiesci: slowniczek + nagrania
node tools/story_words.js status                                              # slowa uzyte w opowiesciach (score)
node tools/stories_auto.js write all 6 && node tools/stories_auto.js translate     # nowe opowiesci przez delegate
node tools/verbs.js build && node tools/tts.js verbs && node tools/verbs.js check   # czasowniki
node tools/reports.js list                                                     # zgloszenia uzytkownikow
node tools/tts.js cards <kurs>                                                 # nagrania kart (Piper)
node tools/course.js dedupe english <talia> --map <mapa> --sql <plik> --write  # scalanie z przeniesieniem postepu
```
