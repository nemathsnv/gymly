// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { APPLE_HEALTH_KEY, appleHealthOn, markSent, setAppleHealthOn, shortcutInput, shortcutUrl, wasSent } from './apple-health.js'

const at = (h, m, s = 0) => new Date(2026, 11, 22, h, m, s).getTime()
const lift = { id: '0025', target: { mode: 'reps' }, sets: [{ w: 60, r: 8, done: true }] }
const treadmill = { id: '0685', target: { mode: 'cardio' }, sets: [{ min: 20, speed: 9, done: true }] }
const workout = (more = {}) => ({ id: 'w1', start: at(7, 5), end: at(7, 50), entries: [lift], ...more })

beforeEach(() => localStorage.clear())

describe('what the shortcut gets', () => {
  it('is the start on this phone\'s clock and the length in minutes', () => {
    expect(shortcutInput(workout())).toEqual({ start: '2026-12-22 07:05', minutes: 45 })
  })
  it('rounds the length and never sends zero', () => {
    expect(shortcutInput(workout({ end: at(7, 50, 40) })).minutes).toBe(46)
    expect(shortcutInput(workout({ end: at(7, 5, 10) })).minutes).toBe(1)
  })
  it('counts cardio beside lifting as strength, and leaves an all-cardio session out', () => {
    expect(shortcutInput(workout({ entries: [treadmill, lift] }))).not.toBeNull()
    expect(shortcutInput(workout({ entries: [treadmill] }))).toBeNull()
  })
  it('is nothing without a usable start and end, sets done, or within a day', () => {
    for (const more of [{ start: undefined }, { end: undefined }, { end: at(7, 5) }, { end: at(6, 0) }, { entries: [] }, { end: at(7, 5) + 25 * 3600e3 }]) {
      expect(shortcutInput(workout(more))).toBeNull()
      expect(shortcutUrl(workout(more))).toBeNull()
    }
    expect(shortcutInput(null)).toBeNull()
  })
  it('goes into the address as text the shortcut reads back unchanged', () => {
    const url = new URL(shortcutUrl(workout()))
    expect(url.href.startsWith('shortcuts://run-shortcut?name=Gymly&input=text&text=')).toBe(true)
    expect(JSON.parse(url.searchParams.get('text'))).toEqual({ start: '2026-12-22 07:05', minutes: 45 })
  })
})

describe('what this phone remembers', () => {
  it('is off until switched on, and keeps what was sent through a switch', () => {
    expect(appleHealthOn()).toBe(false)
    setAppleHealthOn(true)
    markSent(workout())
    setAppleHealthOn(false)
    expect(appleHealthOn()).toBe(false)
    expect(wasSent(workout())).toBe(true)
    expect(wasSent(workout({ id: 'w2' }))).toBe(false)
  })
  it('keeps the last 200, each once', () => {
    for (let i = 0; i < 205; i++) markSent({ id: 'w' + i })
    markSent({ id: 'w204' })
    expect(JSON.parse(localStorage.getItem(APPLE_HEALTH_KEY)).sent).toHaveLength(200)
    expect(wasSent({ id: 'w4' })).toBe(false)
    expect(wasSent({ id: 'w5' })).toBe(true)
  })
  it('reads a broken or blocked store as off', () => {
    localStorage.setItem(APPLE_HEALTH_KEY, '{nope')
    expect(appleHealthOn()).toBe(false)
    const blocked = () => { throw new Error('blocked') }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    try {
      expect(appleHealthOn()).toBe(false)
      expect(markSent(workout())).toBe(false)
    } finally { vi.unstubAllGlobals() }
  })
})
