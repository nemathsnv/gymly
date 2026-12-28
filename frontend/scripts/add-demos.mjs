// Adds a batch of our own exercise demos to the redesign (src/next/media/demos).
//
//   node scripts/add-demos.mjs <folder with the files> [--check]
//
// A batch is, per exercise, <id>-man.avif, <id>-woman.avif and a -still.webp for each, plus an
// ids.json saying which near-identical exercises borrow a demo. Everything is checked before
// anything is copied, so a half-copied or still-rendering batch changes nothing.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EXDB } from '../src/lib/exercises-data.js'

const DEMOS = fileURLToPath(new URL('../src/next/media/demos/', import.meta.url))
const MAX = { clip: 400 * 1024, still: 60 * 1024 }
const FILE = /^(\d{4,5})-(man|woman)(-still\.webp|\.avif)$/

const ascii = (b, at, n) => b.subarray(at, at + n).toString('latin1')
// An AVIF says in its first box whether it is a sequence ('avis') or a single picture ('avif').
const moves = b => ascii(b, 4, 4) === 'ftyp' && ascii(b, 8, Math.max(0, b.readUInt32BE(0) - 8)).includes('avis')
const isWebp = b => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP'

/** { ids, borrow, files, problems, lost } for a batch folder against what the app has now. */
export function readBatch(dir, demos = DEMOS, known = new Set(EXDB.map(e => e.id))) {
  const problems = [], files = [], byId = {}
  for (const f of readdirSync(dir).sort()) {
    if (f === 'ids.json' || f.startsWith('.')) continue
    const [, id, person, end] = FILE.exec(f) || []
    if (!id) { problems.push(`${f}: not a demo's file name`); continue }
    const kind = end === '.avif' ? 'clip' : 'still'
    const b = readFileSync(join(dir, f))
    if (b.length < 32 || (kind === 'clip' ? !moves(b) : !isWebp(b))) problems.push(`${f}: ${kind === 'clip' ? 'not a moving AVIF' : 'not a WebP'}`)
    if (b.length > MAX[kind]) problems.push(`${f}: ${Math.round(b.length / 1024)} KB, over ${MAX[kind] / 1024}`)
    ;(byId[id] ||= []).push(person + end)
    files.push(f)
  }
  const ids = Object.keys(byId).sort()
  for (const id of ids) {
    if (!known.has(id)) problems.push(`${id}: no such exercise`)
    for (const part of ['man.avif', 'man-still.webp', 'woman.avif', 'woman-still.webp']) if (!byId[id].includes(part)) problems.push(`${id}-${part}: missing`)
  }
  const listed = d => (existsSync(join(d, 'ids.json')) ? JSON.parse(readFileSync(join(d, 'ids.json'), 'utf8')) : null)
  const before = listed(demos) || {}
  const now = existsSync(demos) ? readdirSync(demos).map(f => /^(\d+)-man\.\w+$/.exec(f)?.[1]).filter(Boolean) : []
  const own = new Set([...now, ...ids])
  // An exercise that has its own demo now no longer borrows one.
  const borrow = Object.fromEntries(Object.entries(listed(dir) || before).filter(([id]) => !own.has(id)).sort())
  for (const [id, from] of Object.entries(borrow)) {
    if (!known.has(id)) problems.push(`ids.json: ${id} is no exercise`)
    if (!own.has(from)) problems.push(`ids.json: ${id} borrows ${from}, which has no demo`)
  }
  const lost = Object.keys(before).filter(id => !own.has(id) && !borrow[id])
  return { ids, borrow, files, problems, lost }
}

export function addBatch(dir, demos = DEMOS, known) {
  const batch = readBatch(dir, demos, known)
  if (batch.problems.length) return batch
  mkdirSync(demos, { recursive: true })
  // A demo made in an earlier format goes, or the app would hold both.
  for (const f of readdirSync(demos)) if (batch.ids.includes(/^(\d+)-(?:man|woman)\.\w+$/.exec(f)?.[1])) rmSync(join(demos, f))
  for (const f of batch.files) copyFileSync(join(dir, f), join(demos, f))
  writeFileSync(join(demos, 'ids.json'), JSON.stringify(batch.borrow, null, 2) + '\n')
  return batch
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir, flag] = process.argv.slice(2)
  if (!dir) { console.error('usage: node scripts/add-demos.mjs <folder> [--check]'); process.exit(2) }
  const { ids, borrow, problems, lost } = (flag === '--check' ? readBatch : addBatch)(dir)
  if (problems.length) { console.error(problems.join('\n') + `\n${problems.length} problems, nothing copied`); process.exit(1) }
  console.log(`${ids.length} exercises ${flag === '--check' ? 'ready' : 'added'}, ${Object.keys(borrow).length} borrow one`)
  if (lost.length) console.log('no longer borrow a demo: ' + lost.join(' '))
}
