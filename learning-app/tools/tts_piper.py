"""Synteza mowy Piper (lokalne glosy neuronowe) dla tools/tts.js - jedna partia zadan.

Uzycie: python tools/tts_piper.py <jobs.json>
jobs.json: [{"text": "...", "model": "<sciezka .onnx>", "lengthScale": 1.0, "noiseScale": null, "noiseW": null, "out": "<plik .wav>"}, ...]
(noiseScale / noiseW: null = domyslne glosu; noiseW 0 = stala dlugosc glosek)
Model ladowany raz na partie (pierwsze uzycie). Instalacja: pip install piper-tts; glosy:
python -m piper.download_voices --download-dir data/piper en_GB-cori-high fr_FR-siwis-medium es_ES-davefx-medium
"""
import json
import sys
import wave

from piper import PiperVoice, SynthesisConfig


def main(jobs_file):
    with open(jobs_file, encoding='utf-8') as f:
        jobs = json.load(f)
    voices = {}
    for job in jobs:
        model = job['model']
        if model not in voices:
            voices[model] = PiperVoice.load(model)
        config = SynthesisConfig(length_scale=job.get('lengthScale', 1.0),
                                 noise_scale=job.get('noiseScale'), noise_w_scale=job.get('noiseW'))
        with wave.open(job['out'], 'wb') as wav:
            voices[model].synthesize_wav(job['text'], wav, syn_config=config)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Uzycie: python tools/tts_piper.py <jobs.json>')
    main(sys.argv[1])
