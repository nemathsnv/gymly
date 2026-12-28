import { useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { effectiveRoutines, effectiveRoutineIds, nextTrainingDay, streakWeeks, lastBW, setsDoneActive, setUnitsTotal, setsRepsOf, modeOf, isBw, workoutAt } from '../lib/history.js'
import { buildCombinedEntries } from '../lib/session-merge.js'
import { exOr } from '../lib/exercises.js'
import { isWarmupRow } from '../lib/workout-model.js'
import { fmtNum, fmtDate, exerciseNameText, exCount, isoOf, weekStartOf, weekDayOffset, DAYS, DAYN } from '../lib/format.js'
import { t, tn, dateLocale } from '../lib/i18n.js'
import { bwSheet, goalSheet, dayOverrideSheet, calendarSheet, startFlow, starterPlanSheet, weighInsSheet, confirmSheet, exerciseDetailSheet, logPastWorkoutSheet } from '../sheets.jsx'
import { discardWorkout } from '../store/workout-session.js'
import { isPaused } from '../lib/workout-clock.js'
import { habitList, habitStats, entryOf } from '../lib/habits.js'
import { habitName, habitWords, setHabitStatus } from '../components/HabitButtons.jsx'
import { useToday } from '../lib/use-today.js'
import { queueOf, queueView, weekTally, pinState } from '../lib/queue.js'
import { scheduleModeOf } from '../lib/rotation.js'
import { dayNoteOf } from '../lib/day-notes.js'
import { missedAnswerOf } from '../lib/reschedule.js'
import { MOBILE } from '../lib/mobile.js'
import { useConnectionTrouble } from '../components/SyncBanner.jsx'
import { HomeMeasurementCard } from '../views/Measurements.jsx'
import { WeeklySetsHomeLine } from '../components/WeeklySets.jsx'
import { RecapHomeCard } from '../components/Recap.jsx'
import MissedCard from '../components/MissedCard.jsx'
import QueueRow from '../components/QueueRow.jsx'
import Elapsed from '../components/Elapsed.jsx'
import Icon from '../components/Icon.jsx'
import { Body } from './Body.jsx'
import { Line } from './Exercise.jsx'
import { layersOfMany, layersWorked } from './lib/body-layers.js'

// How many weeks the day row can be swiped back and forward.
const WEEKS = 4

const hello = h => (h < 5 ? t('Good night') : h < 12 ? t('Good morning') : h < 18 ? t('Good afternoon') : t('Good evening'))

/** "3 × 8, 82.5 kg" for a built entry: what today's session will really ask for. */
function askOf(e, unit) {
  const work = e.sets.filter(s => !isWarmupRow(s))
  const mode = modeOf({ ...(e.target || {}), id: e.id })
  const base = setsRepsOf({ ...(e.target || {}), id: e.id, mode, sets: work.length || 1, setsMax: 0, reps: work[0]?.r ?? e.target?.reps, repsMin: 0, sec: work[0]?.sec, min: work[0]?.min })
  const w = mode === 'reps' ? work[0]?.w : 0
  return base + (w > 0 ? `, ${isBw({ ...(e.target || {}), id: e.id }) ? '+' : ''}${fmtNum(w)} ${unit}` : '')
}

/** Home: what today is, the one button that starts it, and the few things you log every day. */
export default function Home() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  const trouble = useConnectionTrouble()
  const today = useToday()
  const A = S.active
  const editing = !!A?.editingWorkoutId

  const ids = effectiveRoutineIds(S, today)
  const routines = effectiveRoutines(S, today)
  const moved = S.dayPlan[today] !== undefined && pinState(S, S.dayPlan[today]) !== 'done'
  // What today's plan already has behind it, the same rule as today's app: only a session that
  // covers every routine of the day counts as the day being done.
  const logged = S.workouts.filter(w => w.d === today)
  const queued = queueOf(S)?.ids || []
  const covered = id => !queued.includes(id) && logged.some(w => (Array.isArray(w.routineIds) ? w.routineIds : [w.routineId]).includes(id))
  const done = (routines.every(r => covered(r.id)) && logged.at(-1)) || null
  const rotating = scheduleModeOf(S) === 'rotation'
  const queue = queueView(S, today)
  const liveQ = queueOf(S)
  const managed = !!liveQ && !!S.rotation && liveQ.rotationId === S.rotation.id
  const noNext = rotating && !(queue && !liveQ?.rotationId)
  const upNext = noNext ? null : nextTrainingDay(S, today)
  const fresh = !S.routines.length && !A
  const kind = fresh ? 'new' : done ? 'done' : routines.length ? 'work' : 'rest'

  const show = kind === 'work' ? routines : upNext && (kind === 'done' || kind === 'rest') ? upNext.routines : []
  const showKey = show.map(r => r.id).join()
  const plan = useMemo(() => (show.length ? buildCombinedEntries(S, show.map(r => r.id)).entries : []), [S, showKey])
  const parts = useMemo(() => layersOfMany(plan.map(e => exOr(e.id))), [plan])
  const worked = useMemo(() => layersWorked(S.workouts, exOr, workoutAt, { days: 7 }), [S.workouts])
  const title = routines.map(r => r.name).join(' + ')
  const start = () => { if (A) nav('/workout'); else startFlow(ids) }

  const say = A ? (editing ? t('You are changing a saved workout.') : t('Your workout is running.'))
    : kind === 'new' ? t('Set up a plan once. After that this page tells you what to do each day.')
    : kind === 'done' ? t('{0} is done. Rest well.', done.name || t('Your workout'))
    : kind === 'work' ? (moved ? t('Moved to today: {0}.', title) : t('It’s a training day.'))
    : upNext ? t('Rest day. Next is {0} on {1}.', upNext.routines.map(r => r.name).join(' + '), t(DAYN[upNext.weekday])) : t('Rest day.')

  const discard = () => {
    const id = A?.id
    confirmSheet({
      title: t('Discard workout?'),
      message: setsDoneActive(A) ? t('The sets you logged in this session will be lost.') : t('Nothing was logged, so nothing is saved to your history.'),
      confirmText: t('Discard'), danger: true, onConfirm: () => discardWorkout(id),
    })
  }

  const habits = S.habitsOn !== false ? habitList(S) : []
  const bw = lastBW(S), prev = S.bodyweight.length > 1 ? S.bodyweight[S.bodyweight.length - 2] : null
  const change = bw && prev ? Math.round((bw.w - prev.w) * 100) / 100 : 0
  const tally = weekTally(S, today)

  const rows = max => <>
    {plan.slice(0, max).map((e, i) => <button key={i} type="button" className="nx-hr" onClick={() => exerciseDetailSheet(exOr(e.id))}><b>{exerciseNameText(exOr(e.id))}</b><span>{askOf(e, S.unit)}</span></button>)}
    {plan.length > max && <p className="nx-morex">{t('and {0} more', plan.length - max)}</p>}
  </>

  return <div className="nx-home">
    <div className="nx-head">
      <button type="button" className="day" onClick={() => calendarSheet()} aria-label={t('Open the calendar')}>{new Date().toLocaleDateString(dateLocale(), { weekday: 'short', day: 'numeric', month: 'short' })}<Icon name="chevronDown" /></button>
      <span>
        {S.checkIn !== false && <button type="button" className="ib" onClick={() => nav('/checkin')} aria-label={t('Check in')}><Icon name="qr" /></button>}
        <button type="button" className="ib" onClick={() => nav('/settings')} aria-label={t('Settings') + (trouble ? ', ' + t('Connection problem') : '')}><Icon name="gear" />{trouble && <span className="tab-dot" aria-hidden="true" />}</button>
      </span>
    </div>
    <h1>{hello(new Date().getHours())}{user?.name ? ', ' + user.name.split(' ')[0] : ''}</h1>
    <p className="nx-say">{say}</p>

    {rotating ? (queue ? <div className="nx-card"><QueueRow S={S} today={today} managed={managed} onStart={id => (A ? nav('/workout') : startFlow([id]))} /></div>
      : <Line icon="repeat" title={t('No rotation yet')} sub={t('Set up in Plan')} onClick={() => nav('/plan')} />) : <Week S={S} today={today} />}

    {A && <div className="nx-run">
      <button type="button" onClick={() => nav('/workout')}><span className="g"><b>{A.name}</b><span>{editing ? t('Edit') : <>{!A.backfill && A.start > 0 && <><Elapsed session={A} />, </>}{isPaused(A) ? t('Paused') : t('{0} of {1} sets', setsDoneActive(A), setUnitsTotal(A.entries))}</>}</span></span><em>{t('Back to it')}</em></button>
      {!editing && <button type="button" className="x" onClick={discard} aria-label={t('Discard workout')}><Icon name="trash" /></button>}
    </div>}

    {kind === 'work' && !A && <div className="nx-card nx-day">
      <button type="button" className="hd" onClick={() => dayOverrideSheet(today)}><span className="g"><span>{t('Today’s workout')}</span><b>{title}</b><span>{exCount(plan.length)}</span></span><Body layers={parts} width={114} /></button>
      {rows(6)}
      <button type="button" className="nx-btn" onClick={start}>{t('Start workout')}</button>
      <div className="nx-two"><button type="button" className="lk" onClick={() => dayOverrideSheet(today)}>{t('Change today')}</button><button type="button" className="lk" onClick={() => nav('/workout')}>{t('Do something else')}</button></div>
    </div>}

    {kind === 'new' && <div className="nx-first">
      <button type="button" className="on" onClick={starterPlanSheet}><b>{t('Pick a ready-made plan')}</b><span>{t('The quickest way to start')}</span></button>
      <button type="button" onClick={() => nav('/plan')}><b>{t('Build my own plan')}</b><span>{t('Choose days and exercises')}</span></button>
      <button type="button" onClick={() => startFlow([])}><b>{t('Just train')}</b><span>{t('Start empty and add exercises as you go')}</span></button>
      <button type="button" onClick={() => nav('/settings')}><b>{t('Bring your history')}</b><span>{t('Restore a backup or import from another app')}</span></button>
    </div>}

    {(kind === 'done' || kind === 'rest') && !A && <>
      {Object.keys(worked.sets).length > 0 && <button type="button" className="nx-worn" onClick={() => nav('/stats')}><Body layers={worked} width={236} /><span>{t('What you trained in the last 7 days')}</span></button>}
      {plan.length > 0 && <div className="nx-card nx-day"><button type="button" className="hd" onClick={() => dayOverrideSheet(upNext.iso)}><span className="g"><span>{t(DAYN[upNext.weekday])}</span><b>{upNext.routines.map(r => r.name).join(' + ')}</b><span>{exCount(plan.length)}</span></span><Body layers={parts} width={92} /></button>{rows(3)}
        <div className="nx-two"><button type="button" className="lk" onClick={() => startFlow(upNext.routines.map(r => r.id))}>{t('Do it today')}</button><button type="button" className="lk" onClick={() => nav('/workout')}>{t('Do something else')}</button></div></div>}
      {!plan.length && <Line icon="dumbbell" title={t('Train anyway')} sub={t('Pick a workout or start an empty one')} onClick={() => nav('/workout')} />}
    </>}

    <MissedCard S={S} today={today} />
    <RecapHomeCard S={S} today={today} />

    {S.habitsOn !== false && <>
      <div className="nx-lab"><span>{t('Habits')}</span><button type="button" onClick={() => nav('/habits')}>{habits.length ? t('{0} of {1} today', habits.filter(h => entryOf(S, h.id, today)?.status).length, habits.length) : t('Add one')}<Icon name="chevronRight" /></button></div>
      {habits.map(h => <Habit key={h.id} S={S} h={h} today={today} nav={nav} />)}
    </>}

    {S.showWeightCard !== false && <>
      <div className="nx-lab"><span>{t('Body weight')}</span><button type="button" onClick={() => (bw ? weighInsSheet() : bwSheet())}>{bw ? t('Chart') : t('Add one')}<Icon name="chevronRight" /></button></div>
      <div className="nx-duo">
        <button type="button" className="nx-tile" onClick={() => bwSheet()}><span className="k">{bw ? fmtDate(bw.d, true) : t('Not logged')}<Icon name="plus" /></span><b>{bw ? <>{fmtNum(bw.w)} <i>{S.unit}</i></> : '–'}</b><span>{bw ? (change ? `${change > 0 ? '+' : '−'}${fmtNum(Math.abs(change))} ${S.unit}` : t('No change')) : t('Tap to log')}</span></button>
        <button type="button" className="nx-tile" onClick={goalSheet}><span className="k">{t('Goal')}<Icon name="target" /></span><b>{S.targetW ? <>{fmtNum(S.targetW)} <i>{S.unit}</i></> : '–'}</b><span>{S.targetW && bw ? (Math.abs(S.targetW - bw.w) < 0.05 ? t('reached!') : t(S.targetW > bw.w ? '{0} to gain' : '{0} to lose', fmtNum(Math.abs(S.targetW - bw.w)) + ' ' + S.unit)) : t('Set a goal')}</span></button>
      </div>
    </>}
    <HomeMeasurementCard S={S} onOpen={() => nav('/measurements')} />

    <div className="nx-more">
      <Line icon="flame" title={t('{0} week streak', streakWeeks(S))} sub={`${tally.done}${tally.planned ? ' / ' + tally.planned : ''} ${t('this week')} · ${tn('{0} workout total', '{0} workouts total', S.workouts.length)}`} onClick={() => calendarSheet()} />
      {S.homeMuscleSets === true && <WeeklySetsHomeLine S={S} onOpen={() => nav('/stats?focus=weekly-sets')} />}
      {user && !MOBILE && <Line icon="moon" title={t('Sleep and recovery')} sub="Oura" onClick={() => nav('/oura')} />}
      <Line icon="dumbbell" title={t('Exercises')} sub={t('Find one, see how it is done')} onClick={() => nav('/library')} />
      <Line icon="history" title={t('Log a past workout')} onClick={() => logPastWorkoutSheet()} />
    </div>
  </div>
}

// Seven days, swiped sideways for the weeks around this one. A tap on a day opens what you can do
// with it, in the past or ahead.
function Week({ S, today }) {
  const box = useRef(null)
  useEffect(() => { const el = box.current; if (el) el.scrollLeft = el.clientWidth * WEEKS * (document.documentElement.dir === 'rtl' ? -1 : 1) }, [])
  const doneDays = new Set(S.workouts.map(w => w.d))
  const base = new Date(today + 'T12:00:00')
  const first = weekDayOffset(base.getDay(), weekStartOf(S))
  return <div className="nx-week" ref={box}>{[...Array(WEEKS * 2 + 1).keys()].map(w => <div key={w}>{[...Array(7).keys()].map(i => {
    const d = new Date(base); d.setDate(base.getDate() - first + i + (w - WEEKS) * 7)
    const iso = isoOf(d)
    const planned = effectiveRoutineIds(S, iso).length > 0
    const excused = dayNoteOf(S, iso) || (iso < today && ['skipped', 'moved'].includes(missedAnswerOf(S, iso)?.act))
    const state = doneDays.has(iso) ? 'done' : excused ? 'off' : planned ? 'plan' : ''
    const word = { done: t('Done'), off: t('Skipped'), plan: t('Planned') }[state]
    return <button key={iso} type="button" className={(iso === today ? 'today ' : '') + state} onClick={() => dayOverrideSheet(iso)} aria-label={d.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' }) + (word ? ', ' + word : '')}>
      <span>{t(DAYS[d.getDay()])}</span><i>{d.getDate()}</i><em />
    </button>
  })}</div>)}</div>
}

// One line, two answers. Tapping the answer that is lit takes it back.
function Habit({ S, h, today, nav }) {
  const { current } = habitStats(S, h.id, today)
  const status = entryOf(S, h.id, today)?.status ?? null
  const w = habitWords(h)
  const set = v => setHabitStatus(h.id, today, { status: status === v ? null : v })
  return <div className={'nx-hab' + (status === h.good ? ' good' : '')}>
    <button type="button" className="g" onClick={() => nav('/habits/' + h.id)}><b>{habitName(h)}</b><span>{status ? t(status === h.good ? w.good : w.bad) : current > 0 ? t('Streak (days): {0}', current) : t('Not logged')}</span></button>
    <button type="button" className={'a' + (status === h.bad ? ' on' : '')} aria-pressed={status === h.bad} aria-label={t(w.bad)} onClick={() => set(h.bad)}><Icon name="xmark" /></button>
    <button type="button" className={'a yes' + (status === h.good ? ' on' : '')} aria-pressed={status === h.good} aria-label={t(w.good)} onClick={() => set(h.good)}><Icon name="check" /></button>
  </div>
}
