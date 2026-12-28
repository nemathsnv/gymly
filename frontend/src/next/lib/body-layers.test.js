import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { EXDB } from '../../lib/exercises-data.js'
import { exOr } from '../../lib/exercises.js'
import { layersOf, LAYERS } from './body-layers.js'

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
