import { useEffect, useRef } from 'react'
import { useUI } from '../store/useUI.js'
import { exOr } from '../lib/exercises.js'
import { exerciseNameText } from '../lib/format.js'
import { isWarmupRow, setNumberAt } from '../lib/workout-model.js'
import { setLabel } from '../lib/history.js'
import { speedUnitOf } from '../lib/speed.js'
import { t } from '../lib/i18n.js'
import { resumeWorkout } from '../store/workout-session.js'
import { finishWorkoutSheet, sessionNoteSheet } from '../sheets.jsx'
import SwipeCards from '../components/SwipeCards.jsx'
import Elapsed from '../components/Elapsed.jsx'
import Icon from '../components/Icon.jsx'
import { Line, openSet } from './Exercise.jsx'
import { shortName } from './lib/short-name.js'

const nameOf = e => exerciseNameText(exOr(e.id))
const shortOf = e => shortName(nameOf(e))

/**
 * The running workout. `w` comes from today's ActiveWorkout (views/Workout.jsx), which keeps all
 * of the session's logic; `w.block(idx, nx)` draws one exercise with it. One exercise is on
 * screen, every other one is a tap away on the strip, and the bar at the bottom holds the next step.
 */
export default function Workout({ w }) {
  const { A, S, cur, unit, done, total, nav } = w
  const strip = useRef(null)
  const timer = useUI(s => s.timer), work = useUI(s => s.work)
  useEffect(() => {
    document.body.classList.add('nx-wo')
    return () => { document.body.classList.remove('nx-wo'); openSet(null, null) }
  }, [])
  useEffect(() => {
    const el = strip.current?.querySelector('[aria-selected="true"]')
    if (el) strip.current.scrollTo?.({ left: el.offsetLeft - 20, behavior: 'smooth' })
    window.scrollTo?.({ top: 0 })
  }, [cur, A.entries.length])

  const n = A.entries.length
  const go = idx => { openSet(null, null); w.focusUnit(idx) }
  // After this exercise: the next one with something left, looking on from here and then from the top.
  const left = [...A.entries.keys()].map(k => (cur + 1 + k) % n).find(k => k !== cur && A.entries[k].sets.some(s => !s.done))
  const nx = idx => ({
    preview: idx !== cur,
    together: unit.length > 1 && unit.includes(idx) ? w.ssTitle(unit) : null,
    unpair: () => w.unpairAt(idx),
    nextName: left != null ? shortOf(A.entries[left]) : null,
    goNext: () => go(left),
    discard: w.discardWorkout,
  })
  const jump = () => useUI.getState().openSheet(close => <AllSets w={w} go={go} close={close} />)

  return <div className="nx-work">
    <div className="nx-top">
      <div className="nx-bar">
        <button type="button" className="ib" onClick={() => nav('/home')} aria-label={t('Leave it running and go Home')}><Icon name="chevronDown" /></button>
        <button type="button" className="ttl" onClick={jump} aria-label={t('All exercises and sets')}>
          <b>{A.name}</b><span>{w.clockOn && <><Elapsed session={A} />, </>}{t('{0} of {1} sets', done, total)}</span></button>
        <button type="button" className="ib" onClick={w.openViewMenu} aria-label={t('Workout options')}><Icon name="more" /></button>
        <button type="button" className="fin" onClick={() => finishWorkoutSheet({ onDiscard: w.discardWorkout })}>{t('Finish')}</button>
      </div>
      {w.clockPaused && <div className="nx-paused" role="status"><Icon name="pause" /><span>{t('Workout paused')}</span><button type="button" onClick={() => resumeWorkout()}>{t('Resume')}</button></div>}
      {n > 0 && <div className="nx-strip chips" role="tablist" aria-label={t('Exercises in this workout')} ref={strip}>
        {A.entries.map((e, i) => {
          const d = e.sets.filter(s => s.done).length
          return <button key={i} type="button" role="tab" aria-selected={i === cur} className={'nx-tab' + (d === e.sets.length && d ? ' full' : '')} onClick={() => go(i)}
            aria-label={t('{0}, {1} of {2} sets done', nameOf(e), d, e.sets.length)}>
            <span>{e.sg && <Icon name="link" />}{shortOf(e)}</span>
            <em>{e.sets.map((s, k) => <i key={k} className={s.done ? 'd' : ''} />)}</em></button>
        })}
        <button type="button" className="nx-tab add" onClick={w.addExercise} aria-label={t('Add exercise')}><Icon name="plus" /></button>
      </div>}
    </div>

    {n > 0 ? <SwipeCards index={cur} count={n} revision={A} timerKey={timer && `${timer.endsAt}:${timer.forIdx ?? ''}`} workKey={work?.endsAt}
      onNavigate={d => go(cur + d)} renderPreview={d => (A.entries[cur + d] ? w.block(cur + d, nx(cur + d)) : null)}>
      {w.block(cur, nx(cur))}
    </SwipeCards> : <div className="nx-none"><h1>{t('Pick your first exercise')}</h1><p>{t('Add as you go. It is saved like any other workout.')}</p>
      <button type="button" className="nx-btn" onClick={w.addExercise}>{t('Add exercise')}</button></div>}

    {n > 0 && <div className="nx-more">
      <Line icon="plusCircle" title={t('Add exercise')} onClick={w.addExercise} />
      <Line icon="note" title={A.note ? t('Edit session note') : t('Add session note')} sub={A.note || null} onClick={sessionNoteSheet} />
    </div>}
    {n > 1 && <div className="nx-duo nx-pn">
      <button type="button" className="nx-b2" disabled={cur < 1} onClick={() => go(cur - 1)}><Icon name="chevronLeft" /><span>{cur > 0 ? shortOf(A.entries[cur - 1]) : t('Prev')}</span></button>
      <button type="button" className="nx-b2" disabled={cur >= n - 1} onClick={() => go(cur + 1)}><span>{cur < n - 1 ? shortOf(A.entries[cur + 1]) : t('Next')}</span><Icon name="chevronRight" /></button>
    </div>}
  </div>
}

/** The whole session on one sheet: every set of every exercise, one tap from any of them. */
function AllSets({ w, go, close }) {
  const { A, S } = w
  return <div className="nx-all">
    <h3>{A.name}</h3>
    <p className="muted small">{t('Tap any set to go to it.')}</p>
    {A.entries.map((e, idx) => <div key={idx} className="ex">
      <button type="button" className="nm" onClick={() => { close(); go(idx) }}><b>{nameOf(e)}</b><span>{e.sets.filter(s => s.done).length} / {e.sets.length}</span></button>
      <div className="pips">{e.sets.map((s, i) => <button key={i} type="button" className={s.done ? 'd' : ''} onClick={() => { close(); go(idx); setTimeout(() => openSet(idx, i), 0) }}>
        <b>{isWarmupRow(s) ? t('Warm-up') : t('Set {0}', setNumberAt(e.sets, i))}</b><span>{setLabel(e.id, { ...s, rir: undefined, rpe: undefined }, e.target, speedUnitOf(S))}</span></button>)}</div>
    </div>)}
    <button type="button" className="nx-b2" onClick={() => { close(); w.addExercise() }}>{t('Add exercise')}</button>
  </div>
}
