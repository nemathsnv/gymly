import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { insightsFor } from '../lib/coach-insights.js'
import { exTitle } from '../lib/coach.js'
import { isoOf } from '../lib/format.js'
import { useToday } from '../lib/use-today.js'
import { t } from '../lib/i18n.js'
import { MOBILE } from '../lib/mobile.js'
import { Button } from '../components/ui.jsx'

/** The four weeks the page opens on, ending today. */
export const coachWindow = today => {
  const d = new Date(today + 'T12:00:00')
  d.setDate(d.getDate() - 27)
  return { from: isoOf(d), to: today }
}

/**
 * The line the Coach page opens with. Counted on the device from the log, never written by the
 * model, so it is there before the AI has said anything and when there is no AI at all.
 */
export function leadOf(S, today) {
  const { sessions, strength } = insightsFor(S, coachWindow(today), { topN: 99 })
  if (!sessions) return (S.workouts || []).length ? t('No workouts in the last 4 weeks.') : t('Your training shows up here after your first workout.')
  const said = sessions === 1 ? t('You trained once in the last 4 weeks.') : t('You trained {0} times in the last 4 weeks.', sessions)
  if (!strength.length) return said
  // Under one percent is the estimate wobbling, not a lift that moved.
  const best = strength.filter(x => x.pct > 0).sort((a, b) => b.pct - a.pct)[0]
  const worst = strength.filter(x => x.pct < 0).sort((a, b) => a.pct - b.pct)[0]
  const up = best && t('{0} went up the most, {1}%.', exTitle(best.id), best.pct)
  const down = worst ? t('{0} went down {1}%.', exTitle(worst.id), -worst.pct) : t('Nothing went down.')
  return [said, up, best || worst ? down : t('Your lifts are holding steady.')].filter(Boolean).join(' ')
}

export function CoachLead() {
  const S = useStore(s => s.S)
  return <p className="nx-lead">{leadOf(S, useToday())}</p>
}

/**
 * The Coach tab while there is no conversation to show: the AI is not connected, nobody is signed
 * in, or the first questions are still open. The tab is always in the bar, so it says which of
 * these it is and what to do, rather than sending people back to Home without a word.
 */
export function CoachStart({ offered, children }) {
  const nav = useNavigate()
  const user = useStore(s => s.user)
  // An admin may have connected it a minute ago on another device.
  useEffect(() => { if (!offered) useStore.getState().refreshConfig?.() }, [offered])
  const [title, text, go, to] = offered
    ? [t('Let the Coach help'), t('It builds your plan from a few answers and suggests changes from what you log. Nothing changes until you say so.'), t('Get started'), '/coach/intake']
    : MOBILE ? [t('The Coach isn’t connected yet'), t('Choose how it runs on this phone. Until then it can’t answer or suggest changes.'), t('Set up the Coach'), '/coach/setup']
    : !user ? [t('Sign in to use the Coach'), t('It reads the training saved in your account, so it can’t work as a guest.'), t('Open settings'), '/settings']
    : user.admin ? [t('The Coach isn’t connected yet'), t('It needs an AI account on your server. Until then it can’t answer or suggest changes.'), t('Set up the Coach'), '/admin']
    : [t('The Coach isn’t switched on here'), t('Whoever runs this server can switch it on.')]
  return <div className="narrow chat nx-start">
    <div className="chat-hdr"><div className="grow"><h1>{t('Coach')}</h1></div></div>
    <CoachLead />
    <div className="pcard">
      <div className="pcard-hd"><h2 className="pcard-h">{title}</h2><p className="pcard-sum">{text}</p></div>
      <div className="pcard-ft">{go && <Button variant="primary" onClick={() => nav(to)}>{go}</Button>}</div>
    </div>
    {children}
  </div>
}
