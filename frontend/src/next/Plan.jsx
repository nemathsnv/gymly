import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { DAYN, DAYS, weekStartOf, weekDayOffset, isoOf, fmtDate } from '../lib/format.js'
import { t, dateLocale, exerciseNameFor } from '../lib/i18n.js'
import { effectiveRoutines } from '../lib/history.js'
import { workoutsOn } from '../lib/backfill.js'
import { pinState } from '../lib/queue.js'
import { scheduleModeOf } from '../lib/rotation.js'
import { loadOfWeeklyPlan } from '../lib/muscles.js'
import { exOr } from '../lib/exercises.js'
import { activeProfile } from '../lib/equipment.js'
import { coachAvailable } from '../lib/coach.js'
import { DEMO } from '../lib/demo.js'
import { MOBILE } from '../lib/mobile.js'
import { useToday } from '../lib/use-today.js'
import { DayAssign, DayOverride, starterPlanSheet, menuSheet, planHasRoutines, exportPlanFile, printWholePlan, importPlanFile } from '../sheets.jsx'
import { Schedule, Routines } from '../views/Plan.jsx'
import { muscleTargetsSheet } from '../components/WeeklySets.jsx'
import { Button, Segmented } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import { BodyMap, Crop } from './Body.jsx'
import { Line } from './Exercise.jsx'
import { layersOfMany } from './lib/body-layers.js'
import { shortName } from './lib/short-name.js'

/** What a routine trains, as its picture in a list. */
export function RoutinePic({ r, size }) {
  const layers = useMemo(() => layersOfMany((r?.ex || []).map(e => exOr(e.id))), [r])
  return <Crop layers={layers} size={size} />
}
const namesOf = rs => { const s = rs.flatMap(r => r.ex).map(e => shortName(exerciseNameFor(exOr(e.id)))).join(', '); return s.charAt(0).toLocaleUpperCase() + s.slice(1) }

/** Plan on one page: when you train, what each workout is, and what shapes the plan. */
export default function Plan() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const config = useStore(s => s.config)
  const coachMode = useStore(s => s.coachLocal?.mode)
  const user = useStore(s => s.user)
  const today = useToday()
  const file = useRef(null)
  const mode = scheduleModeOf(S)
  const has = planHasRoutines(S)
  const load = useMemo(() => loadOfWeeklyPlan(S), [S.week, S.routines, S.queue, S.customEx])
  const days = weekOf(S, today).filter(iso => effectiveRoutines(S, iso).length).length
  const profile = S.equipFilterOn ? activeProfile(S) : null
  const share = () => menuSheet({
    title: t('Share or print'),
    subtitle: has ? null : t('Add an exercise to a routine first. An empty plan has nothing to share.'),
    items: [
      { icon: 'share', label: t('Export plan file'), sub: t('A small file a friend can import into their own Gymly. Routines only, none of your workouts or weigh-ins.'), disabled: !has, onClick: exportPlanFile },
      { icon: 'note', label: t('Print / Save as PDF'), disabled: !has, onClick: printWholePlan },
      { icon: 'download', label: t('Import a plan file'), onClick: () => file.current?.click() },
      { icon: 'clipboard', label: t('Load starter plan'), onClick: starterPlanSheet },
    ],
  })
  const empty = !S.routines.length
  const schedule = <Schedule key="s" S={S} update={update} nav={nav} mode={mode} />
  const routines = <Routines key="r" S={S} update={update} nav={nav} />

  return <div className="narrow plan nx-plan">
    <div className="hdr">
      <div><h1>{mode === 'rotation' ? t('Your rotation') : t('Your week')}</h1><div className="sub">{mode === 'rotation' ? t('Train when you can. The next one is always ready.')
        : days === 1 ? t('1 workout this week') : t('{0} workouts this week', days)}</div></div>
      <button type="button" className="iconbtn" onClick={() => nav('/library')} aria-label={t('Exercises')}><Icon name="magnifier" /></button>
      <button type="button" className="iconbtn" onClick={share} aria-label={t('Plan options')}><Icon name="more" /></button>
    </div>
    <input ref={file} type="file" accept="application/json,.json" onChange={ev => { const f = ev.target.files[0]; ev.target.value = ''; importPlanFile(f) }} hidden />
    {empty ? [routines, schedule] : [schedule, routines]}
    <Button variant="tinted" onClick={() => nav('/library')}>{t('All exercises')}</Button>

    {Object.keys(load).length > 0 && <>
      <div className="nx-lab"><span>{t('What this week trains')}</span><button type="button" onClick={() => nav('/stats/planned')}>{t('Every muscle')}<Icon name="chevronRight" /></button></div>
      <BodyMap className="tappable" load={load} onMuscle={() => nav('/stats/planned')} />
    </>}

    <h4 className="sec">{t('Shape the plan')}</h4>
    <div className="nx-more nx-flush">
      {coachAvailable(config, user, { demo: DEMO, mobile: MOBILE, coachMode }) && <Line icon="sparkles" title={t('Coach')} sub={t('Builds and adjusts the plan with you')} onClick={() => nav('/coach')} />}
      <Line icon="clipboard" title={t('Starter plans')} onClick={starterPlanSheet} />
      <Line icon="target" title={t('Set goals per muscle')} onClick={muscleTargetsSheet} />
      <Line icon="share" title={t('Share or print')} onClick={share} />
      <Line icon="kettlebell" title={t('Gym and equipment')} value={profile ? profile.name : t('Everything')} onClick={() => nav('/settings/equipment')} />
    </div>
  </div>
}

/** The seven dates of the week `today` is in, from the day this profile starts its week on. */
function weekOf(S, today) {
  const base = new Date(today + 'T12:00:00')
  const first = weekDayOffset(base.getDay(), weekStartOf(S))
  return [...Array(7).keys()].map(i => { const d = new Date(base); d.setDate(base.getDate() - first + i); return isoOf(d) })
}

/** This week by date, with whatever was moved in it already in its new place. */
export function PlanWeek({ S }) {
  const today = useToday()
  return <div className="nx-days">{weekOf(S, today).map(iso => {
    const rs = effectiveRoutines(S, iso)
    const d = new Date(iso + 'T12:00:00')
    const done = workoutsOn(S, iso)
    const changed = S.dayPlan[iso] !== undefined && pinState(S, S.dayPlan[iso]) !== 'done'
    return <button key={iso} type="button" className={'nx-dayrow' + (iso === today ? ' today' : '') + (rs.length ? '' : ' off')} onClick={() => planDaySheet(iso)}>
      <span className="dt"><span>{t(DAYS[d.getDay()])}</span><b>{d.getDate()}</b></span>
      <span className="g"><b>{rs.length ? rs.map(r => r.name).join(' + ') : t('Rest')}</b>
        {rs.length > 0 && <span className="cap2">{namesOf(rs)}</span>}
        {changed && <em>{t('Only this week')}</em>}</span>
      <Icon name={done.length ? 'check' : 'chevronRight'} />
    </button>
  })}</div>
}

// One day, two questions kept apart: what this weekday always is, and what this one date is.
function PlanDay({ iso, close }) {
  const [every, setEvery] = useState(true)
  const d = new Date(iso + 'T12:00:00')
  return <div className="nx-pday">
    <h3>{every ? t(DAYN[d.getDay()]) : d.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'short' })}</h3>
    <Segmented className="seg-range" value={every} onChange={setEvery} options={[{ value: true, label: t('Every week') }, { value: false, label: t('Only {0}', fmtDate(iso)) }]} />
    <div className="in">{every ? <DayAssign day={d.getDay()} close={close} /> : <DayOverride iso={iso} close={close} />}</div>
  </div>
}
export const planDaySheet = iso => useUI.getState().openSheet(close => <PlanDay iso={iso} close={close} />)
