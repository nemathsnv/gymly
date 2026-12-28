import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { parseHTML } from 'linkedom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CoachStart, leadOf } from './Coach.jsx'

const mocks = vi.hoisted(() => ({ user: null, nav: vi.fn(), refreshConfig: vi.fn() }))
vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.nav }))
vi.mock('../store/useStore.js', () => {
  const snap = () => ({ S: { workouts: [], bodyweight: [] }, user: mocks.user, refreshConfig: mocks.refreshConfig })
  const useStore = pick => pick(snap())
  useStore.getState = snap
  return { useStore }
})

const TODAY = '2026-07-28'
const workout = (d, lifts) => ({ id: d, d, start: Date.parse(d + 'T10:00:00'), entries: Object.entries(lifts).map(([id, w]) => ({ id, mode: 'reps', sets: [{ w, r: 5, done: true }] })) })
const lead = workouts => leadOf({ workouts, bodyweight: [] }, TODAY)

describe('the line the Coach page opens with', () => {
  it('says so when there is nothing to count', () => {
    expect(lead([])).toBe('Your training shows up here after your first workout.')
    expect(lead([workout('2026-05-01', { '0025': 60 })])).toBe('No workouts in the last 4 weeks.')
  })
  it('counts only the last four weeks, today included', () => {
    expect(lead([workout('2026-06-30', { '0025': 60 }), workout('2026-07-01', { '0025': 60 })])).toBe('You trained once in the last 4 weeks.')
    expect(lead([workout('2026-07-01', { '0025': 60 }), workout(TODAY, { '0025': 60 })])).toBe('You trained 2 times in the last 4 weeks. Your lifts are holding steady.')
  })
  it('names what moved, and never says nothing went down when something did', () => {
    const up = lead([workout('2026-07-10', { '0025': 60, '0043': 100 }), workout('2026-07-20', { '0025': 66, '0043': 100 })])
    expect(up).toBe('You trained 2 times in the last 4 weeks. Barbell Bench Press went up the most, 10%. Nothing went down.')
    const down = lead([workout('2026-07-10', { '0025': 60, '0043': 100 }), workout('2026-07-20', { '0025': 60, '0043': 90 })])
    expect(down).toBe('You trained 2 times in the last 4 weeks. Barbell Full Squat went down 10%.')
  })
})

describe('the Coach tab with no conversation to show', () => {
  let root
  afterEach(async () => { await act(async () => root.unmount()) })
  const show = async (user, offered) => {
    mocks.user = user; mocks.nav.mockClear()
    const { window: dom } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>')
    globalThis.window = dom; globalThis.document = dom.document
    for (const k of ['HTMLElement', 'Node', 'Element', 'Event']) globalThis[k] = dom[k]
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const el = document.getElementById('root')
    root = createRoot(el)
    await act(async () => root.render(<CoachStart offered={offered} />))
    const b = el.querySelector('.pcard-ft button')
    if (b) await act(async () => b.dispatchEvent(new dom.Event('click', { bubbles: true })))
    return el.querySelector('.pcard-h').textContent
  }
  it.each([
    ['a guest', null, false, 'Sign in to use the Coach', '/settings'],
    ['an admin', { id: 'a', admin: true }, false, 'The Coach isn’t connected yet', '/admin'],
    ['anyone else', { id: 'b' }, false, 'The Coach isn’t switched on here', null],
    ['someone who has not answered the questions', { id: 'b' }, true, 'Let the Coach help', '/coach/intake'],
  ])('tells %s what is missing and where to go', async (_, user, offered, title, to) => {
    expect(await show(user, offered)).toBe(title)
    if (to) expect(mocks.nav).toHaveBeenCalledWith(to); else expect(mocks.nav).not.toHaveBeenCalled()
  })
})
