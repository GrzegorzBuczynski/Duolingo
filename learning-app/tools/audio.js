/**
 * Narzedzie CLI do porzadkowania zestawow audio.
 *
 * Uzycie:
 *   node tools/audio.js strip <katalog> [--dry-run]
 *     - usuwa okladki (obrazki) z plikow mp3 (bezstratnie, kopiowanie strumienia audio),
 *     - usuwa Thumbs.db i desktop.ini,
 *     - usuwa pozostalosci *.strip.tmp.mp3 z przerwanych uruchomien,
 *     - --dry-run: tylko liczenie i wypisywanie, nic nie zmienia.
 *   node tools/audio.js build <katalogZrodlowy> --lang <kod> --set <idZestawu> [--out <katalog>] [--bitrate 48k] [--jobs N]
 *     - konwertuje mp3 z podkatalogow kategorii ("01 Charakter/0001 el caracter.mp3") do m4a (AAC, mono),
 *     - plik wyjsciowy: <num>.<hash8>.m4a, manifest: index.json w <out>/<lang>/<set>/,
 *     - przyrostowo: pomija pliki niezmienione od poprzedniego uruchomienia.
 *   Przyklad: node tools/audio.js build ../data/hiszpanski_slownictwo_1 --lang es --set slownictwo_1
 */
const fs = require('fs')
const path = require('path')
const os = require('os')
const crypto = require('crypto')
const { spawnSync, spawn } = require('child_process')

const JUNK_NAMES = ['thumbs.db', 'desktop.ini']
const TMP_SUFFIX = '.strip.tmp.mp3'
const USAGE = 'Uzycie: node tools/audio.js strip <katalog> [--dry-run]\n' +
  '        node tools/audio.js build <katalogZrodlowy> --lang <kod> --set <idZestawu> [--out <katalog>] [--bitrate 48k] [--jobs N]'

// Rekurencyjne przejscie katalogu; zwraca liste mp3 i licznik usunietych smieci
function walk(dir, dryRun) {
  const mp3s = []
  let junk = 0
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      const sub = walk(full, dryRun)
      mp3s.push(...sub.mp3s)
      junk += sub.junk
      continue
    }
    const lower = entry.name.toLowerCase()
    if (lower.endsWith(TMP_SUFFIX)) {
      // pozostalosc z przerwanego uruchomienia - nie jest mp3 do przetworzenia
      if (dryRun) console.log(`[TMP] do usuniecia: ${full}`)
      else fs.rmSync(full, { force: true })
      continue
    }
    if (JUNK_NAMES.includes(lower)) {
      if (!dryRun) fs.rmSync(full, { force: true })
      junk++
      continue
    }
    if (lower.endsWith('.mp3')) mp3s.push(full)
  }
  return { mp3s, junk }
}

// Lista typow strumieni pliku lub null przy bledzie
function probeStreams(file) {
  const res = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', file], { encoding: 'utf8' })
  if (res.error || res.status !== 0) return null
  return res.stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
}

// Strumienie + duration w JSON lub null przy bledzie
function probeJson(file) {
  const res = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', file], { encoding: 'utf8' })
  if (res.error || res.status !== 0) return null
  try {
    return JSON.parse(res.stdout)
  } catch (e) {
    return null
  }
}

// Przetwarza jeden plik mp3; zwraca {ok, saved, reason}
function stripFile(file, dryRun) {
  const streams = probeStreams(file)
  if (streams === null) return { ok: false, saved: 0, reason: 'ffprobe nie odczytal pliku' }
  if (!streams.includes('video')) return { ok: true, saved: 0, reason: 'bez okladki' }

  const sizeBefore = fs.statSync(file).size
  if (dryRun) return { ok: true, saved: sizeBefore, reason: 'do usuniecia' }

  const tmp = file + TMP_SUFFIX
  const ff = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-map', '0:a', '-c', 'copy', '-map_metadata', '0', '-id3v2_version', '3', '-write_id3v1', '0', tmp], { encoding: 'utf8' })
  if (ff.error || ff.status !== 0) {
    fs.rmSync(tmp, { force: true })
    return { ok: false, saved: 0, reason: `ffmpeg: ${(ff.stderr || '').trim() || ff.status}` }
  }

  // weryfikacja tmp przed podmiana oryginalu
  const orig = probeJson(file)
  const out = probeJson(tmp)
  const outSize = fs.existsSync(tmp) ? fs.statSync(tmp).size : 0
  const outStreams = out ? (out.streams || []).map((s) => s.codec_type) : []
  if (outSize === 0 || outStreams.length === 0 || !outStreams.every((s) => s === 'audio')) {
    fs.rmSync(tmp, { force: true })
    return { ok: false, saved: 0, reason: 'weryfikacja: zle strumienie lub pusty plik' }
  }
  const d1 = orig && orig.format ? parseFloat(orig.format.duration) : NaN
  const d2 = out.format ? parseFloat(out.format.duration) : NaN
  if (isNaN(d1) || isNaN(d2) || Math.abs(d1 - d2) >= 0.1) {
    fs.rmSync(tmp, { force: true })
    return { ok: false, saved: 0, reason: `weryfikacja: dlugosc ${d1} s -> ${d2} s` }
  }

  fs.renameSync(tmp, file)
  return { ok: true, saved: Math.max(0, sizeBefore - fs.statSync(file).size), reason: 'okladka usunieta' }
}

function strip(dir, dryRun) {
  const { mp3s, junk } = walk(dir, dryRun)
  const total = mp3s.length
  let done = 0
  let stripped = 0
  let noCover = 0
  let errors = 0
  let bytes = 0

  for (const file of mp3s) {
    const res = stripFile(file, dryRun)
    done++
    if (!res.ok) {
      errors++
      console.log(`[BLAD] ${path.relative(dir, file)}: ${res.reason}`)
    } else if (res.reason === 'bez okladki') noCover++
    else {
      stripped++
      bytes += res.saved
    }
    if (done % 50 === 0) console.log(`... ${done}/${total}`)
  }

  const mb = (bytes / 1024 / 1024).toFixed(1)
  if (dryRun) {
    console.log(`mp3: ${total} | okladki do usuniecia: ${stripped} | bez okladki: ${noCover} | bledy: ${errors} | Thumbs.db/desktop.ini: ${junk} | rozmiar plikow z okladka: ${mb} MB`)
    console.log('(dry-run: nic nie zmieniono)')
  } else {
    console.log(`mp3: ${total} | okladki usuniete: ${stripped} | bez okladki: ${noCover} | bledy: ${errors} | Thumbs.db/desktop.ini: ${junk} | zaoszczedzono: ${mb} MB`)
  }
  process.exitCode = errors === 0 ? 0 : 1
}

// Komenda, argumenty pozycyjne i flagi (--dry-run bez wartosci, reszta --klucz wartosc)
function parseArgs(argv) {
  const cmd = argv[0] || ''
  const flags = {}
  const positionals = []
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--dry-run') flags.dryRun = true
    else if (a.startsWith('--')) flags[a.slice(2)] = argv[++i]
    else positionals.push(a)
  }
  return { cmd, flags, positionals }
}

function requireFfmpeg() {
  for (const tool of ['ffmpeg', 'ffprobe']) {
    const res = spawnSync(tool, ['-version'], { encoding: 'utf8' })
    if (res.error || res.status !== 0) {
      console.log('Brak ffmpeg/ffprobe w PATH')
      process.exit(2)
    }
  }
}

// Zrodlo: podkatalogi kategorii "01 Nazwa" z plikami "0001 tekst.mp3"; items posortowane po num
function scanSource(dir) {
  const items = []
  const errors = []
  const seen = new Set()
  const catRe = /^(\d+)\s+(.+)$/
  const fileRe = /^(\d{4})\s+(.+)\.mp3$/i
  const cats = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
  for (const cat of cats) {
    if (!cat.isDirectory()) continue
    const cm = cat.name.normalize('NFC').trim().match(catRe)
    if (!cm) continue
    const files = fs.readdirSync(path.join(dir, cat.name), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    for (const f of files) {
      if (!f.isFile()) continue
      const fm = f.name.normalize('NFC').trim().match(fileRe)
      if (!fm) continue
      const num = fm[1]
      if (seen.has(num)) {
        errors.push(`duplikat numeru ${num}`)
        continue
      }
      seen.add(num)
      const src = path.join(dir, cat.name, f.name)
      const st = fs.statSync(src)
      items.push({
        num,
        category: cm[1],
        categoryName: cm[2].normalize('NFC').trim(),
        text: fm[2].normalize('NFC').trim(),
        src,
        srcSize: st.size,
        srcMtimeMs: Math.floor(st.mtimeMs),
      })
    }
  }
  items.sort((a, b) => a.num.localeCompare(b.num))
  return { items, errors }
}

// Polecenie asynchronicznie (spawn, bez shella) -> {code, stdout, stderr}
function run(cmd, args) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (d) => { stdout += d })
    child.stderr.on('data', (d) => { stderr += d })
    child.on('error', (e) => resolve({ code: -1, stdout, stderr: (stderr + '\n' + String(e)).trim() }))
    child.on('close', (code) => resolve({ code, stdout, stderr }))
  })
}

// Jeden plik -> m4a z hashem w nazwie; zwraca wpis manifestu albo rzuca blad
async function convertItem(item, outDir, bitrate) {
  const tmp = path.join(outDir, `${item.num}.tmp.m4a`)
  const args = [
    '-v', 'error', '-y', '-i', item.src, '-vn', '-map', '0:a:0', '-ac', '1',
    '-c:a', 'aac', '-b:a', bitrate, '-map_metadata', '-1', '-movflags', '+faststart', tmp,
  ]
  const res = await run('ffmpeg', args)
  if (res.code !== 0) {
    fs.rmSync(tmp, { force: true })
    throw new Error((res.stderr || '').trim() || `ffmpeg exit ${res.code}`)
  }
  const hash8 = crypto.createHash('sha1').update(fs.readFileSync(tmp)).digest('hex').slice(0, 8)
  const finalName = `${item.num}.${hash8}.m4a`
  fs.renameSync(tmp, path.join(outDir, finalName))
  // stare pliki tego numeru o innym hashu
  for (const e of fs.readdirSync(outDir, { withFileTypes: true })) {
    if (e.isFile() && e.name.startsWith(`${item.num}.`) && e.name.endsWith('.m4a') && e.name !== finalName
      && !e.name.endsWith('.tmp.m4a')) {
      fs.rmSync(path.join(outDir, e.name), { force: true })
    }
  }
  const probe = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path.join(outDir, finalName)])
  const d = parseFloat((probe.stdout || '').trim())
  return {
    num: item.num,
    category: item.category,
    categoryName: item.categoryName,
    text: item.text,
    file: finalName,
    duration: isNaN(d) ? 0 : Math.round(d * 100) / 100,
    srcSize: item.srcSize,
    srcMtimeMs: item.srcMtimeMs,
  }
}

// Pula zadan o ograniczonej rownoleglosci; onDone po kazdym zakonczonym zadaniu
function pool(items, jobs, worker, onDone) {
  return new Promise((resolve) => {
    const total = items.length
    if (total === 0) return resolve()
    let next = 0
    let done = 0
    const launch = () => {
      if (next >= total) return
      const item = items[next]
      next++
      worker(item)
        .catch(() => {})
        .then(() => {
          done++
          if (onDone) onDone(done, item)
          if (done === total) resolve()
          else launch()
        })
    }
    for (let i = 0; i < jobs; i++) launch()
  })
}

async function build(opts) {
  const { src, lang, set, out, bitrate, jobs } = opts
  const outDir = path.join(out, lang, set)
  fs.mkdirSync(outDir, { recursive: true })

  // pozostalosci *.tmp.m4a z przerwanych uruchomien
  for (const e of fs.readdirSync(outDir, { withFileTypes: true })) {
    if (e.isFile() && e.name.toLowerCase().endsWith('.tmp.m4a')) fs.rmSync(path.join(outDir, e.name), { force: true })
  }

  const manifestPath = path.join(outDir, 'index.json')
  let old = null
  if (fs.existsSync(manifestPath)) {
    try {
      old = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    } catch (e) {
      old = null
    }
  }
  const oldByNum = new Map((old?.items ?? []).filter((it) => it?.num != null).map((it) => [it.num, it]))

  const { items, errors } = scanSource(src)
  for (const err of errors) console.log(`[BLAD] ${err}`)
  const total = items.length
  const currentNums = new Set(items.map((i) => i.num))

  // numery, ktorych nie ma juz w zrodle: plik do kosza
  for (const [num, prev] of oldByNum) {
    if (!currentNums.has(num) && prev.file) fs.rmSync(path.join(outDir, prev.file), { force: true })
  }

  const entries = []
  const toConvert = []
  for (const item of items) {
    const prev = oldByNum.get(item.num)
    const reuse = Boolean(old && prev && old.bitrate === bitrate
      && prev.srcSize === item.srcSize
      && prev.srcMtimeMs === item.srcMtimeMs
      && prev.file
      && fs.existsSync(path.join(outDir, prev.file)))
    if (reuse) {
      const { src: _src, ...meta } = item
      entries.push({ ...meta, file: prev.file, duration: prev.duration })
    } else {
      toConvert.push(item)
    }
  }
  const skipped = entries.length

  let converted = 0
  let processed = skipped
  await pool(toConvert, jobs, async (item) => {
    try {
      entries.push(await convertItem(item, outDir, bitrate))
      converted++
    } catch (e) {
      errors.push(`${item.num} ${item.text}: ${e.message}`)
      console.log(`[BLAD] ${item.num} ${item.text}: ${e.message}`)
    }
  }, () => {
    processed++
    if (processed % 50 === 0) console.log(`... ${processed}/${total}`)
  })

  entries.sort((a, b) => a.num.localeCompare(b.num))
  const manifest = { lang, set, bitrate, generatedAt: new Date().toISOString(), items: entries }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')

  let bytes = 0
  for (const e of entries) {
    const p = path.join(outDir, e.file)
    bytes += fs.existsSync(p) ? fs.statSync(p).size : 0
  }
  const mb = (bytes / 1024 / 1024).toFixed(1)
  console.log(`[${lang}/${set}] plikow: ${total} | skonwertowane: ${converted} | pominiete: ${skipped} | bledy: ${errors.length} | rozmiar: ${mb} MB`)
  process.exitCode = errors.length === 0 ? 0 : 1
}

function requireDir(dir) {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    console.log(`To nie jest katalog: ${dir}`)
    process.exit(2)
  }
}

function main() {
  const { cmd, flags, positionals } = parseArgs(process.argv.slice(2))
  const [dir] = positionals
  if (cmd === 'strip' && dir) {
    requireFfmpeg()
    requireDir(dir)
    strip(dir, Boolean(flags.dryRun))
    return
  }
  if (cmd === 'build' && dir && flags.lang && flags.set) {
    const idRe = /^[a-z0-9_-]+$/
    if (!idRe.test(flags.lang) || !idRe.test(flags.set)) {
      console.log('--lang i --set musza pasowac do /^[a-z0-9_-]+$/')
      process.exit(1)
    }
    requireFfmpeg()
    requireDir(dir)
    const n = parseInt(flags.jobs, 10)
    build({
      src: dir,
      lang: flags.lang,
      set: flags.set,
      out: flags.out || path.join(__dirname, '..', 'media'),
      bitrate: flags.bitrate || '48k',
      jobs: n >= 1 ? n : Math.max(2, os.cpus().length - 1),
    }).catch((e) => {
      console.log(`[BLAD] ${e.message}`)
      process.exitCode = 1
    })
    return
  }
  console.log(USAGE)
  process.exit(1)
}

main()
