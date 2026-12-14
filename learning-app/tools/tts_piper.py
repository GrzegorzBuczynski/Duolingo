"""Synteza mowy Piper (lokalne glosy neuronowe) dla tools/tts.js - jedna partia zadan.

Uzycie: python tools/tts_piper.py <jobs.json>
jobs.json: [{"text": "...", "model": "<sciezka .onnx>", "lengthScale": 1.0, "noiseScale": null, "noiseW": null, "endings": null, "out": "<plik .wav>"}, ...]
(noiseScale / noiseW: null = domyslne glosu; noiseW 0 = stala dlugosc glosek; endings: np. [".", ","] - krotkie haslo
bez znaku konca: pierwsze zakonczenie, po ktorym nagranie nie jest nienaturalnie rozciagniete)
Model ladowany raz na partie (pierwsze uzycie). Instalacja: pip install piper-tts; glosy:
python -m piper.download_voices --download-dir data/piper en_GB-cori-high fr_FR-siwis-medium es_ES-davefx-medium
"""
import io
import json
import sys
import wave

from piper import PiperVoice, SynthesisConfig


def synthesize(voice, text, config):
    buffer = io.BytesIO()
    with wave.open(buffer, 'wb') as wav:
        voice.synthesize_wav(text, wav, syn_config=config)
    with wave.open(io.BytesIO(buffer.getvalue())) as wav:
        return buffer.getvalue(), wav.getnframes() / wav.getframerate()


def synthesize_short(voice, job):
    """Glos potrafi rozciagnac krotkie slowo do 2-3 s ("put."); wtedy inne zakonczenia i inny szum, wygrywa najkrotsze."""
    text = job['text']
    limit = 0.6 + 0.085 * len(text)  # typowe slowo: ok. 0.4 s + 0.06 s na litere
    best = None
    for noise in (job['noiseScale'], 0.5, 0.667, 0.1):
        for ending in job['endings']:
            config = SynthesisConfig(length_scale=job['lengthScale'], noise_scale=noise, noise_w_scale=job['noiseW'])
            data, seconds = synthesize(voice, text + ending, config)
            if best is None or seconds < best[1]:
                best = (data, seconds)
            if seconds <= limit:
                return data
    print(f'[UWAGA] dlugie nagranie {best[1]:.1f} s: {text}')
    return best[0]


def main(jobs_file):
    with open(jobs_file, encoding='utf-8') as f:
        jobs = json.load(f)
    voices = {}
    for job in jobs:
        model = job['model']
        if model not in voices:
            voices[model] = PiperVoice.load(model)
        if job.get('endings'):
            with open(job['out'], 'wb') as f:
                f.write(synthesize_short(voices[model], job))
            continue
        config = SynthesisConfig(length_scale=job.get('lengthScale', 1.0),
                                 noise_scale=job.get('noiseScale'), noise_w_scale=job.get('noiseW'))
        with wave.open(job['out'], 'wb') as wav:
            voices[model].synthesize_wav(job['text'], wav, syn_config=config)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Uzycie: python tools/tts_piper.py <jobs.json>')
    sys.stdout.reconfigure(encoding='utf-8')  # konsola Windows (cp1250) nie zna np. "è" i przerywala nagrywanie
    main(sys.argv[1])
