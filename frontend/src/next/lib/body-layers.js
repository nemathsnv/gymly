// Which of the 28 drawn muscles (src/next/media/body) an exercise lights up: `main` in red,
// `help` in orange. The app's own muscle model (lib/muscles.js) decides which muscles work and
// which of them leads; this only splits its eighteen groups into the finer parts the new body
// shows (front, side and rear shoulder; lats and upper back), from the exercise's own words.
// Pure, so it is tested beside it.
import { musclesOf } from '../../lib/muscles.js'
import { smOf } from '../../lib/exercises.js'
import { isWarmupRow } from '../../lib/workout-model.js'

export const LAYERS = ['chest', 'chestup', 'front', 'side', 'rear', 'biceps', 'brachialis', 'triceps', 'forearms',
  'absup', 'abslow', 'obliques', 'serratus', 'neck', 'traps', 'trapsmid', 'upback', 'rotator', 'lats', 'lowback',
  'glutes', 'glutemed', 'quads', 'hams', 'adductors', 'calves', 'soleus', 'shins']

// Plain words for each part. English until the test version settles; t() translates the ones the
// language packs already know.
export const LAYER_NAME = {
  chest: 'Chest', chestup: 'Upper chest', front: 'Front shoulders', side: 'Side shoulders', rear: 'Rear shoulders',
  biceps: 'Biceps', brachialis: 'Outer upper arm', triceps: 'Triceps', forearms: 'Forearms', absup: 'Abs', abslow: 'Lower abs',
  obliques: 'Obliques', serratus: 'Serratus', neck: 'Neck', traps: 'Traps', trapsmid: 'Middle back', upback: 'Upper back',
  rotator: 'Rotator cuff', lats: 'Lats', lowback: 'Lower back', glutes: 'Glutes', glutemed: 'Side glutes', quads: 'Quads',
  hams: 'Hamstrings', adductors: 'Inner thighs', calves: 'Calves', soleus: 'Lower calves', shins: 'Shins',
}

// Named in one breath when both light up: "Upper back" says enough without "Middle back" after it.
const SAID_WITH = { chestup: 'chest', brachialis: 'biceps', abslow: 'absup', trapsmid: 'upback', soleus: 'calves', glutemed: 'glutes' }

const list = v => (Array.isArray(v) ? v : v ? [v] : [])

function partsOf(slug, name, words, leads) {
  const has = re => re.test(name)
  const says = w => words.includes(w)
  switch (slug) {
    case 'deltoids':
      if (leads) {
        if (has(/rear|reverse fly|reverse pec|face pull|bent over lateral|prone/)) return { main: ['rear'], help: ['side'] }
        if (has(/lateral|side raise|upright row|side lying/)) return { main: ['side'], help: ['front'] }
        if (has(/front raise/)) return { main: ['front'], help: ['side'] }
        if (has(/rotation|cuban/)) return { main: ['rotator', 'rear'], help: ['side'] }
        return { main: ['front', 'side'], help: [] }
      }
      if (has(/shrug/)) return {}
      return has(/row|pull|chin|rear|deadlift/) || says('rear deltoids') ? { help: ['rear'] } : { help: ['front'] }
    case 'chest':
      if (leads) return has(/incline|low to high|low pulley/) ? { main: ['chestup', 'chest'] } : { main: ['chest'], help: says('upper chest') ? ['chestup'] : [] }
      return { help: says('upper chest') && !says('chest') ? ['chestup'] : ['chest'] }
    case 'upper-back': {
      const lats = says('lats') || says('latissimus dorsi') || has(/pulldown|pull-?up|chin-?up|pullover|straight arm/)
      if (!leads) return { help: lats ? ['lats'] : ['upback', 'trapsmid'] }
      return lats && !has(/\brow\b/) ? { main: ['lats'], help: ['upback', 'trapsmid'] } : { main: ['upback', 'trapsmid', 'lats'], help: [] }
    }
    case 'trapezius': return { [leads ? 'main' : 'help']: has(/row|pull|chin|rear|reverse/) && !has(/upright/) ? ['traps', 'trapsmid'] : ['traps'] }
    case 'biceps': {
      const outer = says('brachialis') || has(/hammer|reverse.*curl|cross body/)
      return leads ? { main: outer ? ['biceps', 'brachialis'] : ['biceps'], help: outer ? [] : ['brachialis'] } : { help: ['biceps', 'brachialis'] }
    }
    case 'abs': {
      const low = has(/leg raise|knee raise|reverse crunch|hip raise|leg lift|flutter|scissor/)
      return leads ? (low ? { main: ['abslow'], help: ['absup'] } : { main: ['absup', 'abslow'] }) : { help: ['absup', 'abslow'] }
    }
    case 'gluteal':
      if (leads && (says('abductors') || has(/abduct|clam|side lying|lateral walk|side step/))) return { main: ['glutemed'], help: ['glutes'] }
      return { [leads ? 'main' : 'help']: ['glutes'] }
    case 'calves': return leads ? (has(/seated|bent knee/) ? { main: ['soleus'], help: ['calves'] } : { main: ['calves'], help: ['soleus'] }) : { help: ['calves'] }
    // Drawn as one part each. Hip flexors sit under the skin the body shows, so they light nothing.
    case 'triceps': case 'serratus': case 'obliques': case 'adductors': return { [leads ? 'main' : 'help']: [slug] }
    case 'forearm': return { [leads ? 'main' : 'help']: ['forearms'] }
    case 'lower-back': return { [leads ? 'main' : 'help']: ['lowback'] }
    case 'quadriceps': return { [leads ? 'main' : 'help']: ['quads'] }
    case 'hamstring': return { [leads ? 'main' : 'help']: ['hams'] }
    case 'tibialis': return { [leads ? 'main' : 'help']: ['shins'] }
    default: return {}
  }
}

/** { main, help }: the drawn parts one exercise trains, a part never in both. */
export function layersOf(ex) {
  if (!ex) return { main: [], help: [] }
  const name = String(ex.n || '').toLowerCase()
  const words = [ex.tg, ex.mg, ...list(smOf(ex))].map(w => String(w || '').toLowerCase())
  if (ex.bp === 'neck') return { main: ['neck'], help: /shrug/.test(name) ? ['traps'] : [] }
  const weights = musclesOf(ex)
  const top = Math.max(0, ...Object.values(weights))
  const main = new Set(), help = new Set()
  for (const [slug, w] of Object.entries(weights)) {
    const p = partsOf(slug, name, words, w >= 0.75 || w === top)
    for (const l of p.main || []) main.add(l)
    for (const l of p.help || []) help.add(l)
  }
  return { main: LAYERS.filter(l => main.has(l)), help: LAYERS.filter(l => help.has(l) && !main.has(l)) }
}

/** The same for a list of exercises: a part that leads in any of them is a main one. */
export function layersOfMany(exs) {
  const main = new Set(), help = new Set()
  for (const ex of exs || []) { const l = layersOf(ex); l.main.forEach(x => main.add(x)); l.help.forEach(x => help.add(x)) }
  return { main: LAYERS.filter(l => main.has(l)), help: LAYERS.filter(l => help.has(l) && !main.has(l)) }
}

/** The words for a list of parts, without saying one region twice. */
export const layerWords = (parts, others = []) => parts
  .filter(l => !(SAID_WITH[l] && (parts.includes(SAID_WITH[l]) || others.includes(SAID_WITH[l]))))
  .map(l => LAYER_NAME[l])

/**
 * The body after training: finished work sets of the last `days` days, a main part counting one
 * and a helping part 0.4. Two thirds of the hardest-worked part or more is red, a quarter or more
 * orange. `at(w)` gives a workout's time.
 */
export function layersWorked(workouts, exOf, at, { days = 7, now = Date.now() } = {}) {
  const n = {}
  for (const w of workouts || []) {
    if (!(at(w) > now - days * 864e5)) continue
    for (const e of w.entries || []) {
      const sets = (e.sets || []).filter(s => s.done && !isWarmupRow(s)).length
      if (!sets) continue
      const l = layersOf(exOf(e.id))
      l.main.forEach(x => { n[x] = (n[x] || 0) + sets })
      l.help.forEach(x => { n[x] = (n[x] || 0) + 0.4 * sets })
    }
  }
  const top = Math.max(0, ...Object.values(n))
  return { main: LAYERS.filter(l => n[l] && n[l] >= top * 0.66), help: LAYERS.filter(l => n[l] && n[l] < top * 0.66 && n[l] >= top * 0.25), sets: n }
}
