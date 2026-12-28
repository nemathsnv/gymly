import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { betterWeight, exOr, EXIDX } from '../lib/exercises.js'
import { bestWeightForEntry, completedRepsOf, lastBW, workoutAt, workoutDay } from '../lib/history.js'
import { fmtDate, fmtNum, isoOf, exerciseNameText } from '../lib/format.js'
import { t, tn } from '../lib/i18n.js'
import { loadOfWorkouts, rankOf, MUSCLES, MUSCLE_NAME } from '../lib/muscles.js'
import { fatigueOf } from '../lib/recovery.js'
import { fatigueStateOf } from '../lib/recovery-view.js'
import { weeklyMuscleSets } from '../lib/muscle-targets.js'
import { strengthLevels } from '../lib/strength-level.js'
import { best1RM } from '../lib/onerm.js'
import { hasEffort, hasEstimableEffort } from '../lib/effort.js'
import { progressPhotosOf } from '../views/ProgressPhotos.jsx'
import Stats, { FATIGUE_LEVELS, profileBodyweightKg } from '../views/Stats.jsx'
import { MOBILE } from '../lib/mobile.js'
import { useToday } from '../lib/use-today.js'
import { bwSheet, calendarSheet, exerciseHistorySheet, weighInsSheet, workoutDetailSheet } from '../sheets.jsx'
import { recapSheet } from '../components/Recap.jsx'
import { Button, Segmented } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import { BodyMap, Crop } from './Body.jsx'
import { Line } from './Exercise.jsx'
import { PARTS_OF, layersOf, layersOfMany } from './lib/body-layers.js'

const low = m => t(MUSCLE_NAME[m]).toLocaleLowerCase()
const both = list => (list.length > 1 ? t('{0} and {1}', list[0], list[1]) : list[0])
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d) }

/** What a finished workout trained, as its picture in a list. */
export function WorkoutPic({ w }) {
  const layers = useMemo(() => layersOfMany((w.entries || []).filter(e => (e.sets || []).some(s => s.done)).map(e => exOr(e.id))), [w])
  return <Crop layers={layers} />
}

/** Progress: the body first, then one row for everything there is to look at. */
export default function Progress() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  const today = useToday()
  const [win, setWin] = useState(7)
  const [sel, setSel] = useState(null)
  const W = S.workouts
  const load = useMemo(() => (win === 'rest'
    ? fatigueOf(W, Date.now(), { bodyweightKg: profileBodyweightKg(S), unit: S.unit })
    : loadOfWorkouts(W.filter(w => workoutAt(w) > Date.now() - win * 864e5))), [W, win, S.bodyweight, S.unit])
  const goals = useMemo(() => weeklyMuscleSets(S, today), [S, today])
  const levels = useMemo(() => strengthLevels(S), [S])
  const photos = useMemo(() => progressPhotosOf(S).length, [W])
  // Links into one part of the page as it used to be (Home's weekly sets line, old bookmarks).
  const focus = /[?&]focus=(weekly-volume|weekly-sets)\b/.exec(window.location.hash || '')?.[1]
  if (focus) return <Navigate to={focus === 'weekly-sets' ? '/stats/sets' : '/stats/planned'} replace />

  const rested = win === 'rest'
  const { worked, missed: none } = rankOf(load)
  const missed = none.filter(m => PARTS_OF[m].length)   // hip flexors are not on the figure
  const tired = MUSCLES.filter(m => fatigueStateOf(load[m] || 0) !== 'ready').sort((a, b) => load[b] - load[a])
  const setsOf = m => fmtNum(Math.round((load[m] || 0) * 10) / 10)
  const say = sel ? t(MUSCLE_NAME[sel]) + ': ' + (rested ? t({ ready: 'Ready', recovering: 'Recovering', fatigued: 'Fatigued' }[fatigueStateOf(load[sel] || 0)] || 'Fatigued') : load[sel] ? t('{0} sets', setsOf(sel)) : t('not trained'))
    : rested ? (tired.length ? t('Still recovering: {0}. The rest is ready.', both(tired.slice(0, 2).map(low))) : t('Every muscle is ready.'))
    : !worked.length ? t('No workouts in this period yet.')
    : t('Most work: {0}.', both(worked.slice(0, 2).map(low))) + (missed.length ? ' ' + t('None yet: {0}.', both(missed.slice(0, 2).map(low))) : '')
  const bw = lastBW(S)
  const month = S.bodyweight.filter(b => b.d >= addDays(today, -30))
  const change = month.length > 1 ? Math.round((month.at(-1).w - month[0].w) * 10) / 10 : null
  const done = goals.filter(g => g.status !== 'below').length
  const dayset = new Set(W.map(workoutDay))
  const days = [...Array(28).keys()].map(i => addDays(today, i - 27))
  const lately = W.filter(w => workoutDay(w) >= days[0]).length

  return <div className="nx-prog">
    <div className="hdr"><div><h1>{t('Progress')}</h1></div>
      <button type="button" className="iconbtn" onClick={() => nav('/history')} aria-label={t('History')}><Icon name="history" /></button></div>
    <Segmented value={win} onChange={v => { setWin(v); setSel(null) }} options={[{ value: 7, label: t('7 days') }, { value: 30, label: t('30 days') }, { value: 'rest', label: t('Recovering') }]} />
    <BodyMap className={'tappable' + (rested ? ' hm-fatigue' : '')} load={load} thresholds={rested ? FATIGUE_LEVELS : undefined} selected={sel} onMuscle={m => setSel(s => (s === m ? null : m))} />
    <p className="nx-say2" role="status">{say}</p>
    <Button variant="tinted" onClick={() => nav('/stats/muscles')}>{t('See every muscle')}</Button>

    <h4 className="sec">{t('Strength')}</h4>
    <div className="nx-more nx-flush">
      <Line icon="chartLine" title={t('Lifts')} sub={t('Weight, best single and effort over time')} onClick={() => nav('/stats/lifts')} />
      <Line icon="trophy" title={t('Records')} sub={t('Newest bests and what you could lift once')} onClick={() => nav('/stats/records')} />
      <Line icon="target" title={t('Sets against your goals')} value={W.length ? `${done} / ${goals.length}` : ''} onClick={() => nav('/stats/sets')} />
      {S.routines.length > 0 && <Line icon="list" title={t('Planned sets')} sub={t('What your plan asks of each muscle')} onClick={() => nav('/stats/planned')} />}
      {levels.length > 0 && <Line icon="steps" title={t('Strength levels')} sub={t('Beginner to elite, for your body weight')} onClick={() => nav('/stats/levels')} />}
      {W.length > 0 && <Line icon="sides" title={t('Structural balance')} sub={t('See which lift is holding back the rest.')} onClick={() => nav('/structural-balance')} />}
      {(hasEffort(S) || hasEstimableEffort(S)) && <Line icon="gauge" title={t('Effort')} sub={t('How close to your limit you train')} onClick={() => nav('/stats/effort')} />}
    </div>

    <h4 className="sec">{t('Body')}</h4>
    <button type="button" className="nx-weight" onClick={() => (bw ? nav('/stats/weight') : bwSheet())}>
      <span className="g"><b>{bw ? <>{fmtNum(bw.w)} <i>{S.unit}</i></> : t('Body weight')}</b><span>{!bw ? t('Tap to log') : change == null ? fmtDate(bw.d, true) : change ? t('{0} in 30 days', `${change > 0 ? '+' : '−'}${fmtNum(Math.abs(change))} ${S.unit}`) : t('No change')}</span></span>
      {S.bodyweight.length > 2 && <Spark ys={S.bodyweight.slice(-14).map(b => b.w)} />}
    </button>
    <div className="nx-more nx-flush">
      <Line icon="ruler" title={t('Measurements')} sub={(S.measurements || []).length ? t('Last check-in {0}', fmtDate(S.measurements.at(-1).d, true)) : t('Waist, arms, body fat')} onClick={() => nav('/measurements')} />
      <Line icon="image" title={t('Photos')} sub={t('Compare any two')} value={photos || ''} onClick={() => nav('/progress-photos')} />
      {user && !MOBILE && <Line icon="moon" title={t('Sleep and recovery')} sub={t('Next to your training')} onClick={() => nav('/oura')} />}
    </div>

    <h4 className="sec">{t('Workouts')}</h4>
    <button type="button" className="nx-four" onClick={() => nav('/history')}>
      <span className="grid">{days.map(d => <i key={d} className={dayset.has(d) ? 'on' : ''} />)}</span>
      <span className="ft">{lately === 1 ? t('1 workout in 4 weeks') : t('{0} workouts in 4 weeks', lately)}<Icon name="chevronRight" /></span>
    </button>
    <div className="nx-more nx-flush">
      <Line icon="grid" title={t('Your year')} sub={tn('{0} workout total', '{0} workouts total', W.length)} onClick={() => nav('/stats/activity')} />
      <Line icon="calendar" title={t('Calendar')} onClick={() => calendarSheet()} />
      <Line icon="share" title={t('Share your week')} onClick={() => recapSheet({ kind: 'week', from: addDays(today, -6), to: today })} />
      <Line icon="share" title={t('Share your month')} onClick={() => recapSheet({ kind: 'month', from: today.slice(0, 8) + '01', to: today })} />
    </div>
  </div>
}

function Spark({ ys }) {
  const lo = Math.min(...ys), hi = Math.max(...ys), w = 104, h = 36
  return <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true"><polyline fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
    points={ys.map((y, i) => `${2 + i * (w - 4) / (ys.length - 1)},${3 + (hi === lo ? .5 : (hi - y) / (hi - lo)) * (h - 6)}`).join(' ')} /></svg>
}

const TITLE = { muscles: 'Muscles', sets: 'Sets against your goals', planned: 'Planned sets', levels: 'Strength levels', effort: 'Effort', weight: 'Body weight', lifts: 'Lifts', activity: 'Your year', records: 'Records' }

/** One part of Progress on a page of its own. The numbers and charts are the same ones as today's. */
export function ProgressPart() {
  const nav = useNavigate()
  const { part } = useParams()
  if (!TITLE[part]) return <Navigate to="/stats" replace />
  return <div className={'nx-part nx-part-' + part}>
    <div className="hdr"><button type="button" className="iconbtn" onClick={() => nav('/stats')} aria-label={t('Progress')}><Icon name="chevronLeft" /></button><div><h1>{t(TITLE[part])}</h1></div></div>
    {part === 'weight' && <WeightNow />}{part === 'records' ? <Records /> : <Stats part={part} />}{part === 'weight' && <WeighIns />}
  </div>
}

function WeightNow() {
  const S = useStore(s => s.S)
  const bw = lastBW(S)
  return bw && <p className="nx-big"><b>{fmtNum(bw.w)}</b> {S.unit}<span>{fmtDate(bw.d, true)}</span></p>
}
function WeighIns() {
  const S = useStore(s => s.S)
  return <div className="nx-more">{S.bodyweight.slice(-8).reverse().map(b => <button key={b.d} type="button" className="nx-hr" onClick={() => weighInsSheet()}><span>{fmtDate(b.d, true)}</span><b>{fmtNum(b.w)} {S.unit}</b></button>)}</div>
}

// The set behind a record: the best weight of that day, with the reps it was done for.
function bestSetText(w, id, unit) {
  let best = null
  for (const e of w.entries.filter(e => e.id === id)) {
    const kg = bestWeightForEntry(e)
    if (!(kg > 0) || (best && betterWeight(id, best.kg, kg) === best.kg)) continue
    best = { kg, r: Math.max(0, ...e.sets.filter(s => s.done && s.w === kg).map(completedRepsOf)) }
  }
  return best && `${fmtNum(best.kg)} ${unit}${best.r ? ' × ' + best.r : ''}`
}

function Records() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const [all, setAll] = useState(false)
  const newest = useMemo(() => [...S.workouts].reverse().flatMap(w => [...new Set(w.prs || [])].map(id => ({ id, w }))).slice(0, 30), [S.workouts])
  const single = useMemo(() => [...new Set(S.workouts.flatMap(w => w.entries.map(e => e.id)))]
    .map(id => ({ id, b: best1RM(S, id) })).filter(x => x.b).sort((a, b) => b.b.est - a.b.est), [S.workouts, S.oneRmFormula, S.exEquip])
  if (!newest.length && !single.length) return <div className="empty"><div className="ico"><Icon name="trophy" /></div>{t('Finish your first workout and your records will show up here.')}</div>
  const name = id => (EXIDX[id] ? exerciseNameText(EXIDX[id]) : id)
  const row = (key, id, sub, value, onClick) => <button key={key} type="button" className="nx-rec" onClick={onClick}>
    <Crop layers={layersOf(exOr(id))} /><span className="g"><b className="cap">{name(id)}</b><span>{sub}</span></span><span className="v">{value}</span></button>
  return <>
    {newest.length > 0 && <><h4 className="sec">{t('Newest')}</h4>
      {newest.slice(0, all ? 30 : 5).map((x, i) => row(i, x.id, fmtDate(x.w.d, true), bestSetText(x.w, x.id, S.unit), () => workoutDetailSheet(x.w)))}</>}
    {single.length > 0 && <><h4 className="sec">{t('Best single, estimated')}</h4>
      {single.slice(0, all ? undefined : 6).map(x => row(x.id, x.id, t('From {0}', `${fmtNum(x.b.w)} ${S.unit} × ${x.b.r}`), `${fmtNum(x.b.est)} ${S.unit}`, () => exerciseHistorySheet(x.id)))}</>}
    {(newest.length > 5 || single.length > 6) && <Button onClick={() => setAll(v => !v)}>{all ? t('Show less') : t('Show more')}</Button>}
    <div className="nx-more"><Line icon="calculator" title={t('How it is worked out')} sub={t('Pick the 1RM formula')} onClick={() => nav('/settings/units')} /></div>
  </>
}
