# Narzędzia CLI

Dokumentacja: [`docs/narzedzia/`](../../docs/narzedzia/README.md)

```bash
cd learning-app
node tools/audio.js strip ../data/<zestaw> [--dry-run]                       # usun okladki z mp3
node tools/audio.js build ../data/<zestaw> --lang es --set slownictwo_1        # mp3 -> AAC mono (media/)
node tools/vocab.js build slownictwo_1 && node tools/vocab.js check           # zestaw slownictwa
node tools/decks.js check                                                      # talie z plikow JSON
node tools/course.js check                                                     # duplikaty w kursach, kolektory (bramka)
node tools/tts.js check && node tools/tts.js stories                         # opowiesci: slowniczek + nagrania (Windows)
node tools/course.js dedupe english <talia> --map <mapa> --sql <plik> --write  # scalanie z przeniesieniem postepu
```
