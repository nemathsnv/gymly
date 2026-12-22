// Finished workouts to Apple Health from the home-screen web app. A web page cannot write to
// HealthKit, but it can open a shortcut the person made in Apple's Shortcuts app, and the "Log
// Workout" action there can. So Gymly fills in the start and the length and opens that shortcut
// when a workout is finished. Oura and Whoop read the workout from Apple Health (docs/OURA.md).
//
// Strength sessions only: "Log Workout" takes its workout type from the shortcut, not from what is
// passed in, so a session that is all cardio would be filed as the wrong thing.
//
// A fact about this phone, not about the training log (as in health-sync.js): kept in localStorage
// and never in S, so it does not sync, ride in a backup, or switch on somewhere else.
import { sessionType } from './health-connect.js'

export const SHORTCUT_NAME = 'Gymly'
export const APPLE_HEALTH_KEY = 'gymly_apple_health_v1'
const MAX_MINUTES = 24 * 60
const SENT_KEEP = 200

const pad = n => String(n).padStart(2, '0')
// This phone's wall clock, without an offset: the shortcut reads it on the same phone.
const wallClock = ms => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** What the shortcut gets: { start, minutes }, or null for a workout it could not file right. */
export function shortcutInput(w) {
  const start = Number(w?.start), end = Number(w?.end)
  if (!(start > 0) || !(end > start) || sessionType(w) !== 'strength_training') return null
  const minutes = Math.max(1, Math.round((end - start) / 60000))
  return minutes > MAX_MINUTES ? null : { start: wallClock(start), minutes }
}

/** The address that runs the shortcut with this workout, or null. */
export function shortcutUrl(w) {
  const input = shortcutInput(w)
  return input && `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}&input=text&text=${encodeURIComponent(JSON.stringify(input))}`
}

// Private browsing and a full store both throw; then it is simply off, or forgets what was sent.
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(APPLE_HEALTH_KEY))
    if (v && typeof v === 'object') return { on: v.on === true, sent: Array.isArray(v.sent) ? v.sent : [] }
  } catch { /* off */ }
  return { on: false, sent: [] }
}
function save(v) {
  try { localStorage.setItem(APPLE_HEALTH_KEY, JSON.stringify(v)); return true } catch { return false }
}
const keyOf = w => String(w?.id ?? w?.start)

export const appleHealthOn = () => load().on
export const setAppleHealthOn = on => save({ ...load(), on: !!on })
/** Handed to the shortcut from this phone before. Whether Apple Health took it is not known here. */
export const wasSent = w => load().sent.includes(keyOf(w))
export function markSent(w) {
  const v = load(), k = keyOf(w)
  return save({ ...v, sent: [...v.sent.filter(x => x !== k), k].slice(-SENT_KEEP) })
}
