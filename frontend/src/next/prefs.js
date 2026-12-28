// The test version's own switches. Kept on this device, never in the synced profile: today's app
// does not know them and must not have to carry them.
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'

const get = k => { try { return localStorage.getItem(k) } catch { return null } }
const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { /* private mode */ } }

const CLASSIC = 'gym_next_classic', NOASK = 'gym_next_noask'
export const classicOn = () => get(CLASSIC) === '1'
export const asksEffort = () => get(NOASK) !== '1'

// A write to the UI store redraws the workout screen, which reads both switches as it renders.
const redraw = () => useUI.setState({ nxRev: Date.now() })

/** The test version's own entries for the workout's ⋯ menu. */
export function workoutMenu(A) {
  const live = A && !A.editingWorkoutId && !A.backfill
  if (!live) return []
  const classic = classicOn()
  return [
    !classic && { icon: 'gauge', label: t('Ask how many reps were left'), sub: t('After each set'), on: asksEffort(), onClick: () => { set(NOASK, asksEffort() ? '1' : null); redraw() } },
    { icon: 'layout', label: classic ? t('Use the new workout screen') : t('Use the old workout screen'), sub: classic ? null : t('Nothing you logged changes'), onClick: () => { set(CLASSIC, classic ? null : '1'); redraw() } },
  ]
}
