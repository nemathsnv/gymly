// Two builds on one origin: today's app at the root and the redesign's test build at next/. They
// share the browser's caches, so each worker may only touch what is its own.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { stampSw } from '../../scripts/sw-stamp.mjs'
import { appBase } from './app-base.js'

const SW = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8')

function boot(stamp, href, cached) {
  const on = {}, gone = [], asked = []
  const store = { match: async () => ({}), keys: async () => [], put: async () => {} }
  const caches = { open: async () => store, keys: async () => cached, delete: async k => gone.push(k), match: async () => undefined }
  const self = { addEventListener: (k, f) => { on[k] = f }, clients: { claim: async () => {} }, registration: {}, skipWaiting: () => {} }
  new Function('self', 'caches', 'location', 'fetch', stampSw(SW, { stamp }))(self, caches, new URL(href), async r => { asked.push(r); return { ok: false } })
  const answers = url => { let hit = false; on.fetch({ request: { url, method: 'GET', headers: new Headers() }, respondWith: p => { hit = true; Promise.resolve(p).catch(() => {}) }, waitUntil: () => {} }); return hit }
  const activate = async () => { let p; on.activate({ waitUntil: x => { p = x } }); await p; return gone }
  return { answers, activate }
}
const KEPT = ['opengym-rt-old', 'opengym-rt-now', 'opengym-rt-next-old', 'opengym-rt-next-now', 'opengym-media-v1', 'opengym-device']

describe('two builds on one origin', () => {
  it('sweeps only its own earlier builds', async () => {
    expect(await boot('now', 'https://gym.example/sw.js', KEPT).activate()).toEqual(['opengym-rt-old'])
    expect(await boot('next-now', 'https://gym.example/next/sw.js', KEPT).activate()).toEqual(['opengym-rt-next-old'])
  })
  it('leaves the test build and the API alone, and answers for the app itself', () => {
    const root = boot('now', 'https://gym.example/sw.js', [])
    expect(root.answers('https://gym.example/next/')).toBe(false)
    expect(root.answers('https://gym.example/api/data')).toBe(false)
    expect(root.answers('https://gym.example/assets/a.js')).toBe(true)
    const next = boot('next-now', 'https://gym.example/next/sw.js', [])
    expect(next.answers('https://gym.example/api/data')).toBe(false)
    expect(next.answers('https://gym.example/next/assets/a.js')).toBe(true)
  })
  it('keeps the API where the page is in every ordinary build', () => {
    expect(appBase({ pathname: '/next/' })).toBe('/next/')
  })
})
