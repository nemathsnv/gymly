import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { EXDB } from '../../lib/exercises-data.js'
import { exOr } from '../../lib/exercises.js'
import { MUSCLES } from '../../lib/muscles.js'
import { layersOf, layersWorked, cropOf, LAYERS, PARTS_OF } from './body-layers.js'

const of = id => layersOf(exOr(id))

describe('which parts of the body an exercise lights', () => {
  it('names only parts there is a picture for', () => {
    const known = new Set(LAYERS)
    const bad = EXDB.filter(e => { const p = of(e.id); return [...p.main, ...p.help].some(k => !known.has(k)) })
    expect(bad.map(e => e.id)).toEqual([])
    const files = readdirSync(new URL('../media/body/', import.meta.url)).join(' ')
    expect(LAYERS.filter(k => !files.includes(k))).toEqual([])
  })
  it('never lights a part as leading and helping at once', () => {
    expect(EXDB.filter(e => { const p = of(e.id); return p.help.some(k => p.main.includes(k)) }).map(e => e.id)).toEqual([])
  })
  it('leaves hardly any exercise dark', () => {
    const dark = EXDB.filter(e => { const p = of(e.id); return !p.main.length && !p.help.length })
    expect(dark.length / EXDB.length).toBeLessThan(0.01)
  })
})

describe('the demos', () => {
  const ids = JSON.parse(readFileSync(new URL('../media/demos/ids.json', import.meta.url)))
  it('every borrowed demo belongs to an exercise that exists', () => {
    for (const [from, to] of Object.entries(ids)) for (const id of [from, to]) expect(EXDB.some(e => e.id === id), id).toBe(true)
  })
})

describe('the small pictures', () => {
  const inside = c => c.x >= 0 && c.y >= 0 && c.x + c.w <= 1.001 && c.y + c.w * 8 / 9 <= 1.001
  it('cuts a square that stays on the picture, whatever the exercise', () => {
    expect(EXDB.filter(e => !inside(cropOf(of(e.id)))).map(e => e.id)).toEqual([])
    for (const l of LAYERS) expect(inside(cropOf({ main: [l] })), l).toBe(true)
    expect(inside(cropOf({}))).toBe(true)
  })
  it('shows the side the muscles are on: front for the chest, back for the lats and calves', () => {
    expect(cropOf({ main: ['chest'], help: ['triceps'] }).x).toBeLessThan(.5)
    expect(cropOf({ main: ['lats'], help: ['biceps'] }).x).toBeGreaterThan(.5)
    expect(cropOf({ main: ['calves', 'soleus'] }).x).toBeGreaterThan(.5)
  })
  it('knows the drawn parts of every muscle group the app counts', () => {
    for (const m of MUSCLES) expect(PARTS_OF, m).toHaveProperty([m])
    expect(Object.values(PARTS_OF).flat().filter(l => !LAYERS.includes(l))).toEqual([])
  })
})

describe('the body after training', () => {
  const now = Date.parse('2026-12-28T12:00:00Z'), day = 864e5
  const set = (over = {}) => ({ w: 60, r: 8, done: true, ...over })
  const bench = (ago, sets) => ({ at: now - ago * day, entries: [{ id: '0025', sets }] })
  const worked = (ws, days) => layersWorked(ws, exOr, w => w.at, { days, now })
  it('counts finished work sets inside the period only', () => {
    const ws = [bench(1, [set(), set(), set({ done: false }), set({ phase: 'warmup' })]), bench(20, [set()])]
    expect(worked(ws, 7).sets.chest).toBe(2)
    expect(worked(ws, 30).sets.chest).toBe(3)
  })
  it('is grey with nothing logged', () => {
    expect(worked([], 7)).toEqual({ main: [], help: [], sets: {} })
  })
})
