"""Partia zlecen do narzedzia `delegate` (ten sam kod, co serwer MCP: limity, log kosztow, zapis tylko w repozytorium).

Uzycie: python tools/delegate_batch.py <jobs.json>
jobs.json: {"outDir": "tmp/...", "parallel": 8, "reasoning": "low", "temperature": 0.3, "maxTokens": 30000,
            "jobs": [{"name": "en_A1_1", "system": "...", "task": "..."}]}
Wynik zlecenia: <outDir>/<name>.txt. Na koniec jedna linia JSON: {ok: [...], failed: {name: powod}, calls, tokensIn, tokensOut, cost}.
Katalog narzedzia: DELEGATE_TOOL_DIR (domyslnie ../../LLms/delegation_tool obok repozytorium). Klucz czyta samo
narzedzie ze zmiennej srodowiskowej - ten skrypt go nie dotyka.
"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
TOOL_DIR = os.environ.get('DELEGATE_TOOL_DIR') or os.path.join(ROOT, '..', 'LLms', 'delegation_tool')


def main(jobs_file):
    with open(jobs_file, encoding='utf-8') as f:
        batch = json.load(f)
    os.environ['DELEGATE_WORKSPACE'] = ROOT
    os.environ['DELEGATE_REASONING'] = batch.get('reasoning', 'low')
    if batch.get('temperature') is not None:
        os.environ['DELEGATE_TEMPERATURE'] = str(batch['temperature'])
    sys.path.insert(0, os.path.realpath(TOOL_DIR))
    from server import run_delegate, stats_data

    def run(job):
        out = f"{batch['outDir']}/{job['name']}.txt"
        try:
            msg = run_delegate(job['task'], system=job['system'], max_tokens=batch.get('maxTokens', 30000),
                               output_path=out, overwrite=True)
        except Exception as e:  # zerwane polaczenie itp. - zlecenie do ponowienia, reszta partii dziala dalej
            msg = f'BŁĄD: {type(e).__name__}: {e}'
        return job['name'], msg

    empty = {'count': 0, 'tokens_in': 0, 'tokens_out': 0, 'cost_usd': 0}
    before = (stats_data() or {}).get('total', empty)
    with ThreadPoolExecutor(batch.get('parallel', 8)) as pool:
        results = list(pool.map(run, batch['jobs']))
    after = (stats_data() or {}).get('total', empty)
    print(json.dumps({
        'ok': [n for n, m in results if m.startswith('Zapisano')],
        'failed': {n: m[:200] for n, m in results if not m.startswith('Zapisano')},
        'calls': after['count'] - before['count'],
        'tokensIn': after['tokens_in'] - before['tokens_in'],
        'tokensOut': after['tokens_out'] - before['tokens_out'],
        'cost': round(after['cost_usd'] - before['cost_usd'], 4),
    }))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Uzycie: python tools/delegate_batch.py <jobs.json>')
    main(sys.argv[1])
