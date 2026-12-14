#!/usr/bin/env node
/**
 * Naprawa zgloszen bledow (tabela feedback). Automatyczne poprawki tylko dla kont, ktore nie naduzywaja zgloszen
 * (zaufanie inne niz low, widok feedback_trust); pozostale rozpatruje wlasciciel na ekranie Zgloszenia.
 *
 *   node tools/reports.js list            - otwarte zgloszenia pogrupowane (ten sam blad z kilku kont razem)
 *   node tools/reports.js audio           - zgloszona wymowa: nowe nagranie innym ustawieniem glosu, podmiana w tresci
 *                                           i strona do odsluchu tmp/zgloszenia/odsluch.html (stare / nowe)
 *   node tools/reports.js texts           - literowki: ocena i propozycja poprawki (delegate) -> tmp/zgloszenia/propozycje.json
 *   node tools/reports.js apply <id...>   - wprowadza obejrzane propozycje do tresci i zamyka zgloszenia
 *   node tools/reports.js done <id...>    - zamyka jako poprawione;  reject <id...> - jako niesluszne
 *
 * Baza: domyslnie kontener dev pod WSL; inna (np. Raspberry Pi) przez zmienna REPORTS_PSQL - polecenie powloki,
 * ktore czyta SQL ze standardowego wejscia (docs/narzedzia/zgloszenia.md).
 */
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const { ROOT, createSender, parseAnswer } = require('./delegate')
const tts = require('./tts')

const CONTENT = path.join(__dirname, '..', 'backend', 'src', 'main', 'resources', 'content')
const WORK = path.join(ROOT, 'tmp', 'zgloszenia')
const PROPOSALS = path.join(WORK, 'propozycje.json')
const DEV_PSQL = ['wsl', ['-e', 'docker', 'exec', '-i', 'infra-db-1', 'sh', '-c', 'psql -U "$POSTGRES_USER" -d app -At -v ON_ERROR_STOP=1']]
const AUDIO = /\/media\/([a-z]{2})\/tts\/([0-9a-f]{12}\.m4a)/g

function sql(query) {
  const remote = process.env.REPORTS_PSQL
  const res = remote
    ? spawnSync(remote, { shell: true, input: query, encoding: 'utf8' })
    : spawnSync(...DEV_PSQL, { input: query, encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } })
  if (res.status !== 0) throw new Error('psql: ' + (res.stderr || res.error?.message || '').trim())
  return res.stdout.trim()
}

/** Otwarte zgloszenia od najstarszych, z zaufaniem konta (bez nazw kont - narzedziu nie sa potrzebne). */
function openReports() {
  const out = sql(`SELECT coalesce(json_agg(r), '[]') FROM (
    SELECT f.id, f.kind, f.text, f.context, f.target, f.user_id AS account, coalesce(t.level, 'normal') AS trust
    FROM feedback f LEFT JOIN feedback_trust t ON t.user_id = f.user_id
    WHERE f.kind <> 'note' AND f.done_at IS NULL ORDER BY f.id) r;`)
  return JSON.parse(out).map((r) => ({ ...r, context: JSON.parse(r.context) }))
}

const ids = (args) => {
  const list = args.map(Number)
  if (!list.length || list.some((n) => !Number.isInteger(n) || n <= 0)) throw new Error('Podaj numery zgłoszeń')
  return list
}

function close(list, outcome) {
  const n = sql(`WITH c AS (UPDATE feedback SET done_at = now(), outcome = '${outcome}'
    WHERE id IN (${list.join(',')}) AND kind <> 'note' AND done_at IS NULL RETURNING 1) SELECT count(*) FROM c;`)
  console.log(`zamkniete (${outcome}): ${n}`)
}

/** Ten sam blad: nagranie albo miejsce i tresc. */
const subject = (r) => r.target || [r.context.course, r.context.place, r.context.question].filter(Boolean).join(' · ')

function grouped(reports) {
  const groups = new Map()
  for (const r of reports) {
    const key = `${r.kind}|${subject(r)}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(r)
  }
  return [...groups.values()].sort((a, b) => new Set(b.map((r) => r.account)).size - new Set(a.map((r) => r.account)).size)
}

function cmdList() {
  const reports = openReports()
  for (const group of grouped(reports)) {
    const [first] = group
    const low = group.every((r) => r.trust === 'low') ? ' [konta z przewaga odrzuconych]' : ''
    console.log(`${first.kind} | kont: ${new Set(group.map((r) => r.account)).size} | id: ${group.map((r) => r.id).join(' ')}${low}`)
    console.log(`   ${[first.context.course, first.context.place, first.context.question].filter(Boolean).join(' · ')}`)
    group.filter((r) => r.text).forEach((r) => console.log(`   „${r.text}”`))
  }
  console.log(`otwartych: ${reports.length}`)
}

const trusted = (reports) => reports.filter((r) => r.trust !== 'low')

// ---------- wymowa ----------

/** Wszystkie napisy z tresci zadania - wsrod nich jest tekst nagrania. */
function strings(value) {
  if (typeof value === 'string') return [value]
  return value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []
}

/** Nagranie wskazane w zgloszeniu: { rel, lang, text, rate }; null, gdy nie wiadomo ktore albo jakiego tekstu. */
function reportedAudio(r) {
  let task = r.context.task ?? ''
  try { task = JSON.parse(task) } catch (e) { /* uciety opis zadania */ }
  const found = [...new Map([...`${r.target ?? ''} ${JSON.stringify(task)}`.matchAll(AUDIO)].map((m) => [m[0], m])).values()]
  const wanted = r.target ? found.slice(0, 1) : found
  if (wanted.length !== 1) return null
  const [, lang, name] = wanted[0]
  const texts = new Set([...strings(task), r.context.question ?? ''].flatMap((t) => [t, tts.speechText(t), ...tts.words(t)]))
  const match = tts.identify(lang, name, [...texts])
  return match && { lang, ...match }
}

function contentFiles(dir = CONTENT) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name)
    return e.isDirectory() ? contentFiles(full) : e.name.endsWith('.json') ? [full] : []
  })
}

/** Podmiana napisow w plikach tresci; pary [stary, nowy]. Zwraca liczbe zmienionych plikow. */
function replaceInContent(pairs) {
  let changed = 0
  for (const file of contentFiles()) {
    const before = fs.readFileSync(file, 'utf8')
    const after = pairs.reduce((text, [from, to]) => (text.includes(from) ? text.split(from).join(to) : text), before)
    if (after !== before) { fs.writeFileSync(file, after, 'utf8'); changed++ }
  }
  return changed
}

const html = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

function cmdAudio() {
  fs.mkdirSync(WORK, { recursive: true })
  const rows = []
  const unknown = []
  for (const group of grouped(trusted(openReports().filter((r) => r.kind === 'audio')))) {
    const audio = group.map(reportedAudio).find(Boolean)
    if (!audio) { unknown.push(...group); continue }
    const fixed = tts.recordAgain(audio)
    if (!fixed) { unknown.push(...group); continue }
    rows.push({ ...audio, next: fixed.rel, variant: fixed.variant, ids: group.map((r) => r.id) })
    console.log(`${audio.lang} "${audio.text}": ustawienie ${fixed.variant}, zgloszenia ${group.map((r) => r.id).join(' ')}`)
  }
  if (rows.length) {
    console.log(`podmiana w plikach tresci: ${replaceInContent(rows.map((r) => [r.rel, r.next]))}`)
    const media = (rel) => `../../learning-app/media/${rel}`
    fs.writeFileSync(path.join(WORK, 'odsluch.html'), `<!doctype html><meta charset="utf-8"><title>Odsłuch poprawek</title>
<table cellpadding="6"><tr><th>słowo</th><th>było</th><th>jest</th><th>po sprawdzeniu</th></tr>
${rows.map((r) => `<tr><td>${r.lang}: ${html(r.text)}</td><td><audio controls src="${media(r.rel)}"></audio></td><td><audio controls src="${media(r.next)}"></audio></td><td>node tools/reports.js done ${r.ids.join(' ')}</td></tr>`).join('\n')}
</table>\n`, 'utf8')
    console.log('odsluch: tmp/zgloszenia/odsluch.html; po sprawdzeniu: done <id>, zle nadal - uruchom audio jeszcze raz (kolejne ustawienie)')
  }
  if (unknown.length) console.log(`do recznego sprawdzenia (nie wiadomo, ktore nagranie, albo brak dalszych ustawien): ${unknown.map((r) => r.id).join(' ')}`)
}

// ---------- tresc ----------

function cmdTexts() {
  const reports = trusted(openReports().filter((r) => ['typo', 'other'].includes(r.kind)))
  if (!reports.length) { console.log('brak zgloszen tresci'); return }
  fs.mkdirSync(WORK, { recursive: true })
  const prompts = path.join(WORK, 'polecenia')
  fs.mkdirSync(prompts, { recursive: true })
  fs.copyFileSync(path.join(__dirname, 'reports-polecenie.txt'), path.join(prompts, 'tresc.txt'))
  const { send, summary } = createSender({ workDir: 'tmp/zgloszenia', prompts, reasoning: 'high' })
  const jobs = []
  for (let i = 0; i < reports.length; i += 10) {
    jobs.push({ name: `t${i}`, task: JSON.stringify(reports.slice(i, i + 10).map(({ id, kind, text, context: c }) => (
      { id, kind, text, place: c.place, question: c.question, answer: c.answer, task: c.task }))) })
  }
  const proposals = {}
  for (const text of send('tresc', jobs).values()) Object.assign(proposals, parseAnswer(text) || {})
  fs.writeFileSync(PROPOSALS, JSON.stringify(proposals, null, 1) + '\n', 'utf8')
  for (const r of reports) {
    const p = proposals[r.id]
    console.log(`${r.id} ${p?.verdict ?? 'brak odpowiedzi'}: ${p?.verdict === 'fix' ? `„${p.old}” -> „${p.new}” ` : ''}${p?.reason ?? ''}`)
  }
  console.log(`${summary()}\nobejrzyj propozycje, potem: apply <id> (fix), reject <id> (ok) albo popraw recznie i done <id>`)
}

function cmdApply(args) {
  const proposals = JSON.parse(fs.readFileSync(PROPOSALS, 'utf8'))
  const closed = []
  for (const id of ids(args)) {
    const p = proposals[id]
    if (p?.verdict !== 'fix' || !p.old || !p.new || p.old === p.new) { console.log(`${id}: brak propozycji poprawki`); continue }
    // tylko cale napisy JSON - poprawka nie zmieni fragmentu innego zdania
    const changed = replaceInContent([[JSON.stringify(p.old), JSON.stringify(p.new)]])
    console.log(`${id}: „${p.old}” -> „${p.new}”, plikow ${changed}`)
    if (changed) closed.push(id)
    else console.log(`   napisu nie ma w content/ (slownictwo: tabela w tools/vocab) - popraw recznie i uzyj done ${id}`)
  }
  if (closed.length) {
    close(closed, 'fixed')
    console.log('na koniec: node tools/tts.js check && node tools/tts.js stories (nagrania zmienionych zdan), node tools/course.js check')
  }
}

function main() {
  const [cmd, ...args] = process.argv.slice(2)
  const commands = {
    list: cmdList, audio: cmdAudio, texts: cmdTexts, apply: cmdApply,
    done: (a) => close(ids(a), 'fixed'), reject: (a) => close(ids(a), 'rejected'),
  }
  if (!commands[cmd]) {
    console.log(`Uzycie: node tools/reports.js ${Object.keys(commands).join(' | ')}`)
    process.exitCode = 1
    return
  }
  try {
    commands[cmd](args)
  } catch (e) {
    console.log('[BLAD] ' + e.message)
    process.exitCode = 1
  }
}

if (require.main === module) main()
