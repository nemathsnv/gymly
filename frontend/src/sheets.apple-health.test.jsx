// @vitest-environment happy-dom
// "Send to Apple Health": on Finish, the button on a past workout, and the card in Settings. It
// opens a shortcut on the phone; what goes to it is lib/apple-health.test.js.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { DEF, useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { finishWorkout, workoutDetailSheet } from './sheets.jsx'
import AppleHealthCard from './components/AppleHealthCard.jsx'
import { appleHealthOn, setAppleHealthOn } from './lib/apple-health.js'

const device = vi.hoisted(() => ({ apple: true }))
vi.mock('./lib/sound.js', async orig => ({ ...(await orig()), appleTouchDevice: () => device.apple, beep: () => {} }))

const mounted = []
const render = el => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(el))
  return host
}
const topSheet = () => {
  const sheet = useUI.getState().sheets.at(-1)
  return render(sheet.render(() => useUI.getState().closeSheet(sheet.id)))
}
const button = (host, text) => [...host.querySelectorAll('button')].find(b => b.textContent.trim() === text)
const click = el => act(() => { el.click() })

const start = new Date(2026, 11, 22, 7, 5).getTime()
const entries = [{ id: '0025', target: { mode: 'reps' }, sets: [{ w: 60, r: 8, done: true }] }]
const workout = { id: 'w1', d: '2026-12-22', start, end: start + 45 * 60000, name: 'Push', vol: 480, prs: [], routineIds: [], entries }

let go
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  device.apple = true
  localStorage.clear()
  setAppleHealthOn(true)
  useUI.setState({ sheets: [], toast: vi.fn() })
  useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'kg', routines: [], workouts: [workout], active: null }, user: null })
  document.body.innerHTML = ''
  go = vi.spyOn(window.location, 'assign').mockImplementation(() => {})
})
afterEach(() => {
  act(() => { mounted.splice(0).forEach(r => r.unmount()) })
  go.mockRestore()
})

describe('Send to Apple Health', () => {
  it('opens the shortcut from a past workout, and asks before a second copy', () => {
    workoutDetailSheet(workout)
    const host = topSheet()
    click(button(host, 'Send to Apple Health'))
    expect(go).toHaveBeenCalledTimes(1)
    expect(JSON.parse(new URL(go.mock.calls[0][0]).searchParams.get('text'))).toEqual({ start: '2026-12-22 07:05', minutes: 45 })
    click(button(host, 'Sent to Shortcuts'))
    expect(go).toHaveBeenCalledTimes(1)
    click(button(topSheet(), 'Send again'))
    expect(go).toHaveBeenCalledTimes(2)
  })

  const finishNow = (more = {}, set = {}) => {
    const now = Date.now()
    useStore.setState(s => ({ S: { ...s.S, workouts: [], active: { id: 'a1', d: '2026-12-22', name: 'Push', start: now - 40 * 60000, routineIds: [], entries: [{ id: '0025', target: { mode: 'reps' }, sets: [{ w: 60, r: 8, done: true, at: now, ...set }] }], ...more } } }))
    act(() => finishWorkout())
  }

  it('goes by itself on Finish, once the workout is saved, and the finish screen says so', () => {
    let saved = null
    go.mockImplementation(() => { saved = JSON.parse(localStorage.getItem('gym_state_v1'))?.workouts?.length })
    finishNow()
    // In the same tap: iOS opens another app for nothing less.
    expect(go).toHaveBeenCalledTimes(1)
    expect(saved).toBe(1)
    expect(JSON.parse(new URL(go.mock.calls[0][0]).searchParams.get('text')).minutes).toBe(40)
    const host = topSheet()
    expect(host.textContent).toContain('Workout complete!')
    expect(button(host, 'Sent to Shortcuts')).toBeTruthy()
    expect(go).toHaveBeenCalledTimes(1)
  })

  it('waits for the answer when Finish asks about unchecked sets first', () => {
    finishNow({}, { done: false })
    expect(go).not.toHaveBeenCalled()
  })

  it('leaves a workout logged for an earlier day to the button', () => {
    const at = Date.now() - 3 * 86400e3
    finishNow({ start: at, backfill: { d: '2026-12-19', start: at, min: 45, durMin: 45 } })
    expect(go).not.toHaveBeenCalled()
    expect(useStore.getState().S.workouts).toHaveLength(1)
    expect(button(topSheet(), 'Send to Apple Health')).toBeTruthy()
  })

  it('does nothing on Finish while switched off', () => {
    setAppleHealthOn(false)
    finishNow()
    expect(go).not.toHaveBeenCalled()
    expect(topSheet().textContent).toContain('Workout complete!')
  })

  it('is not there while switched off, on another device, or for an all-cardio session', () => {
    const shown = w => { workoutDetailSheet(w); return !!button(topSheet(), 'Send to Apple Health') }
    expect(shown({ ...workout, id: 'c', entries: [{ id: '0685', target: { mode: 'cardio' }, sets: [{ min: 20, done: true }] }] })).toBe(false)
    setAppleHealthOn(false)
    expect(shown(workout)).toBe(false)
    setAppleHealthOn(true)
    device.apple = false
    expect(shown(workout)).toBe(false)
  })
})

describe('the Settings card', () => {
  it('switches on for this phone and opens the setup steps', () => {
    localStorage.clear()
    const host = render(<AppleHealthCard />)
    expect(host.textContent).not.toContain('Set up the shortcut')
    click(host.querySelector('[role="switch"], input[type="checkbox"]'))
    expect(appleHealthOn()).toBe(true)
    expect(host.textContent).toContain('Set up the shortcut')
    expect(topSheet().querySelectorAll('li')).toHaveLength(7)
    expect(useStore.getState().S).not.toHaveProperty('appleHealth')
  })
  it('stays away on anything but an iPhone or iPad', () => {
    device.apple = false
    expect(render(<AppleHealthCard />).innerHTML).toBe('')
  })
})
