/**
 * Wspolne wysylanie partii zlecen do `delegate` (delegate_batch.py): uzywaja go stories_auto.js i verbs.js.
 * Lista zlecen i odpowiedzi zostaja w tmp/zlecenia/<katalog>/<rodzaj>/ (poza gitem).
 */
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const ROOT = path.join(__dirname, '..', '..')
const PYTHON = process.env.PYTHON || 'python'

/**
 * workDir - katalog wzgledem ROOT; prompts - katalog z poleceniami (<rodzaj>.txt = pelna instrukcja systemowa);
 * temperature - brak = wg konfiguracji narzedzia; reasoning - poziom "myslenia" modelu. options.parallel i options.reasoning mozna zmieniac miedzy partiami.
 */
function createSender({ workDir, prompts, reasoning, temperature }) {
  const usage = { calls: 0, tokensIn: 0, tokensOut: 0, cost: 0 }
  const options = { parallel: 8, reasoning }

  /** Wysyla zlecenia [{ name, task }] rownolegle; zwraca Map name -> odpowiedz (bez nieudanych). */
  function send(kind, jobs) {
    if (!jobs.length) return new Map()
    const outDir = `${workDir}/${kind}`
    fs.mkdirSync(path.join(ROOT, outDir), { recursive: true })
    const jobsFile = path.join(ROOT, outDir, 'jobs.json')
    const system = fs.readFileSync(path.join(prompts, `${kind}.txt`), 'utf8')
    const batch = { outDir, parallel: options.parallel, reasoning: options.reasoning, temperature, jobs: jobs.map((j) => ({ ...j, system })) }
    fs.writeFileSync(jobsFile, JSON.stringify(batch), 'utf8')
    const res = spawnSync(PYTHON, [path.join(__dirname, 'delegate_batch.py'), jobsFile],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
    if (res.status !== 0) throw new Error('delegate_batch: ' + (res.stderr || res.stdout).trim().slice(-500))
    const report = JSON.parse(res.stdout.trim().split('\n').pop())
    for (const k of Object.keys(usage)) usage[k] += report[k]
    for (const [name, why] of Object.entries(report.failed)) console.log(`  [${kind}] ${name}: ${why}`)
    return new Map(report.ok.map((name) => [name, fs.readFileSync(path.join(ROOT, outDir, `${name}.txt`), 'utf8')]))
  }

  const summary = () => `delegate: wywolan ${usage.calls}, tokeny ${usage.tokensIn} wej. / ${usage.tokensOut} wyj., koszt $${usage.cost.toFixed(4)}`
  return { send, usage, options, summary }
}

/** Odpowiedz modelu (blok json) -> obiekt; null, gdy to nie jest poprawny JSON. */
function parseAnswer(text) {
  try {
    const data = JSON.parse(text.trim().replace(/^`{3}\w*\s*/, '').replace(/\s*`{3}$/, ''))
    return data && typeof data === 'object' ? data : null
  } catch (e) {
    return null
  }
}

module.exports = { ROOT, createSender, parseAnswer }
