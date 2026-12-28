import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { setLabel, isBw } from '../lib/history.js'
import { isWarmupRow, isSideSet, dropsOf, clustersOf, isFailureSet } from '../lib/workout-model.js'
import { speedUnitOf } from '../lib/speed.js'
import { fmtNum } from '../lib/format.js'
import { setNoteOf } from '../lib/set-notes.js'
import { REST_MAX } from '../lib/duration.js'
import { t, exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { exerciseDetailSheet, exerciseHistorySheet, exerciseNoteSheet, setNoteSheet, finishWorkoutSheet } from '../sheets.jsx'
import { adjustRestSheet } from '../components/RestTimer.jsx'
import Icon from '../components/Icon.jsx'
import { Demo } from './Body.jsx'
import { layersOf, layerWords } from './lib/body-layers.js'
import { shortName } from './lib/short-name.js'
import { asksEffort } from './prefs.js'

const clock = sec => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')
/** Opens set `i` of exercise `idx`, or, with null, goes back to the next set to do. */
export const openSet = (idx, i) => useUI.setState({ nxSel: i == null ? null : { idx, i } })

/**
 * One exercise of a running workout. `c` is what today's ExerciseBlock (views/Workout.jsx) works
 * out for it: the columns, the steppers, the handlers. This decides only what it looks like: the
 * set you are on is open and in thumb's reach, every other one is a line you can tap.
 */
export default function Exercise({ c }) {
  const { S, entry, entryIdx, ex, nx } = c
  const update = useStore(s => s.update)
  const sel = useUI(s => (s.nxSel?.idx === entryIdx ? s.nxSel.i : null))
  const count = entry.sets.length
  // A row added, removed or copied moves the ones after it, so what was opened by hand is let go.
  const rows = useRef(count)
  useEffect(() => { if (rows.current !== count) { rows.current = count; openSet(null, null) } }, [count])
  const nextOpen = entry.sets.findIndex(s => !s.done)
  const at = sel != null && sel < count ? sel : nextOpen
  // The set you are on is never under the bar: as the sets above it pile up, or the rest starts and
  // the bar grows, the page moves just far enough.
  const box = useRef(null)
  const resting = useUI(s => !!s.timer)
  useEffect(() => {
    if (nx.preview) return
    const id = requestAnimationFrame(() => {
      const act = box.current?.querySelector('.nx-act')?.getBoundingClientRect()
      const dock = document.querySelector('[data-nx-dock]')?.getBoundingClientRect()
      const head = document.querySelector('.nx-top')?.getBoundingClientRect()
      if (!act || !dock || !head) return
      const under = act.bottom + 8 - dock.top
      // Scrolled past it (a set tapped from far down the page), it comes back below the header.
      const over = act.top - 8 - head.bottom
      const by = under > 0 ? Math.min(under, Math.max(0, over)) : over < 0 ? over : 0
      if (by) window.scrollBy?.({ top: by, behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(id)
  }, [at, resting, nx.preview])
  const size = S.gifSize === 'off' ? 'off' : S.gifSize === 'mini' ? 'small' : 'big'
  const setSize = v => update(s => { s.gifSize = v })
  const parts = layersOf(ex)
  const main = layerWords(parts.main).join(', '), help = layerWords(parts.help, parts.main).join(', ')
  const info = () => exerciseDetailSheet(ex)

  const title = <div className="nx-title">
    <button type="button" className={'nx-name ' + exerciseNameClass(ex)} onClick={info} aria-label={exerciseNameFor(ex) + '. ' + t('How to do it')}>
      <h1>{exerciseNameFor(ex)}</h1><Icon name="info" />
    </button>
    {(main || help) && <p className="nx-mus">{main && <span><i className="m" />{main}</span>}{help && <span><i className="h" />{help}</span>}</p>}
  </div>

  // The weight and reps last time, set against set: the third work set beside the third one then.
  const past = c.refSets || []
  const lastOf = i => {
    if (isWarmupRow(entry.sets[i])) return ''
    const k = entry.sets.slice(0, i).filter(s => !isWarmupRow(s)).length
    return c.refBest ? past[0] || '' : past[k] || ''
  }
  const refWord = c.refBest ? t('Best') : t('Last time')

  const row = (s, i) => {
    const warm = isWarmupRow(s), side = c.sideTagOf(s)
    const name = warm ? t('Warm-up') : t('Set {0}', c.setNumOf(s, i))
    const left = s.rir != null ? (s.rir === 0 ? t('none left') : t('{0} left', fmtNum(s.rir))) : s.rpe != null ? 'RPE ' + fmtNum(s.rpe) : ''
    return <button type="button" className={'nx-row' + (s.done ? ' done' : '')} onClick={() => openSet(entryIdx, i)}
      aria-label={c.trendSay(i, `${name}${side ? ', ' + side : ''}, ${rowText(c, s)}${s.done ? ', ' + t('Done') : ''}`)}>
      <span className="k">{name}{side && <em>{side}</em>}</span>
      <b>{rowText(c, s)}{c.trendMark(i)}</b>
      <span className="r">{s.done ? left : lastOf(i) && `${c.refBest ? t('best') : t('last')} ${lastOf(i)}`}</span>
      {s.done && <Icon name="check" />}
    </button>
  }

  const open = (s, i) => {
    const warm = isWarmupRow(s), side = c.sideTagOf(s), sided = c.perSide && isSideSet(s)
    const lines = [c.col1, c.col2, c.col3 && !c.col3.eff ? c.col3 : null].filter(Boolean)
    return <div className={'nx-act' + (s.done ? ' done' : '')}>
      <div className="hd">
        <b>{warm ? t('Warm-up') : t('Set {0}', c.setNumOf(s, i))}{side ? ' · ' + side : ''}</b>
        <span>{s.max && !warm ? t('Max: as many reps as you can') : lastOf(i) ? `${refWord} ${lastOf(i)}` : ''}</span>
        <button type="button" className="ib" onClick={() => c.openSetMenu(s, i)} aria-label={t('Options for this set')}><Icon name="more" /></button>
      </div>
      {sided ? ['L', 'R'].map(k => <div key={k} className="side">
        <p>{k === 'L' ? t('Left') : t('Right')}{s.sides[k].done && <Icon name="check" />}</p>
        <div className="pair">{lines.map((col, n) => <Field key={n} label={unitOf(c, col)}>{c.sideCell(s.sides[k], i, k, col, 'w')}</Field>)}</div>
        <div className="subs">{c.sideExtras(s, i, k)}</div>
      </div>) : <div className={'pair n' + lines.length}>{lines.map((col, n) => <Field key={n} label={unitOf(c, col)}>{c.cell(s, i, col, 'w')}</Field>)}</div>}
      {!sided && !warm && c.mode === 'reps' && (dropsOf(s).length > 0 || clustersOf(s).length > 0) && <div className="subs">{c.setExtras(s, i)}</div>}
      <div className="load">{c.loadText(String(i))}</div>
      {setNoteOf(s) && <button type="button" className="nx-note" onClick={() => setNoteSheet(entryIdx, i, warm ? t('Warm-up') : t('Set {0}', c.setNumOf(s, i)))}><Icon name="note" />{setNoteOf(s)}</button>}
    </div>
  }

  const notes = [
    c.cfgNote && { k: 'plan', icon: 'clipboard', text: c.cfgNote },
    c.standingNote && { k: 'std', icon: 'info', text: c.standingNote },
    c.pinnedNote && { k: 'pin', icon: 'pin', text: c.pinnedNote.note },
    entry.note && { k: 'own', icon: 'note', text: entry.note, tap: () => exerciseNoteSheet(entryIdx) },
  ].filter(Boolean)

  return <div className="nx-ex" ref={box}>
    {size === 'big' && <>
      <div className="nx-stage"><Demo ex={ex} onTap={info} label={t('How to do it')} />
        <button type="button" className="nx-size" onClick={() => setSize('mini')}><Icon name="minimize" />{t('Smaller')}</button></div>
      {title}
    </>}
    {size === 'small' && <div className="nx-side"><Demo ex={ex} small onTap={() => setSize('full')} label={t('Make it bigger')} />{title}</div>}
    {size === 'off' && <div className="nx-side">{title}<button type="button" className="nx-size still" onClick={() => setSize('full')}>{t('Demo')}</button></div>}

    {nx.together && <p className="nx-tag"><Icon name="link" /><span>{nx.together}</span><button type="button" onClick={nx.unpair}>{t('Unpair')}</button></p>}
    {entry.noProg === true && <p className="nx-tag"><Icon name="chartLineSlash" /><span>{t('Not counted for progression')}</span>{c.onNoProg && <button type="button" onClick={() => c.onNoProg(false)}>{t('Undo')}</button>}</p>}
    {notes.map(n => n.tap ? <button key={n.k} type="button" className="nx-note" onClick={n.tap}><Icon name={n.icon} />{n.text}</button>
      : <p key={n.k} className="nx-note"><Icon name={n.icon} />{n.text}</p>)}

    <div className="nx-sets">{entry.sets.map((s, i) => <div key={i}>{i === at ? c.swipe(s, i, open(s, i)) : c.swipe(s, i, row(s, i))}</div>)}</div>

    <div className="nx-two">
      <button type="button" className="lk" onClick={c.onAddSet}><Icon name="plus" />{t('Add set')}</button>
      <button type="button" className="lk" onClick={() => exerciseHistorySheet(entry.id)}>{t('Last times')}</button>
    </div>

    <div className="nx-more">
      {c.guidance && c.onProgressionSettings && <Line icon={c.plan.kind === 'up' ? 'arrowUp' : c.plan.kind === 'deload' ? 'arrowDown' : 'lightbulb'} title={t('Why these numbers')} sub={t(...c.guidance.why)} onClick={c.onProgressionSettings} />}
      <Line icon="slider" title={t('Exercise options')} sub={t('Swap, warm-up, note, rest, superset, order')} onClick={c.openMore} />
    </div>

    {!nx.preview && createPortal(<Dock c={c} at={at} byHand={sel != null && sel !== nextOpen} nextOpen={nextOpen} />, document.body)}
  </div>
}

/** What a set reads as on its line: "82.5 kg × 8", "0:45", "12 reps". */
function rowText(c, s) {
  const { S, entry, mode } = c
  if (mode === 'reps' && !isSideSet(s) && !dropsOf(s).length && !clustersOf(s).length) {
    const f = isFailureSet(s) ? ' ' + t('F') : ''
    if (isBw({ ...(entry.target || {}), id: entry.id })) return (s.w > 0 ? `+${fmtNum(s.w)} ${S.unit} × ${s.r || 0}` : `${s.r || 0} ${t('reps')}`) + f
    return `${fmtNum(s.w || 0)} ${S.unit} × ${s.max && !s.done ? t('max') : s.r || 0}${f}`
  }
  const bare = x => ({ ...x, rir: undefined, rpe: undefined })
  return setLabel(entry.id, { ...bare(s), ...(s.sides ? { sides: { L: bare(s.sides.L), R: bare(s.sides.R) } } : {}) }, entry.target, speedUnitOf(S))
}

const unitOf = (c, col) => (col.f === 'w' ? c.weightUnit : col.f === 'r' ? t('reps') : col.f === 'min' ? t('minutes') : col.f === 'sec' ? t('seconds') : col.hd)

const Field = ({ label, children }) => <div className="nx-field">{children}<em>{label}</em></div>

export function Line({ icon, title, sub, value, onClick }) {
  return <button type="button" className="nx-line" onClick={onClick}>
    {icon && <Icon name={icon} />}<span className="g"><b>{title}</b>{sub && <span>{sub}</span>}</span>{value && <span className="v">{value}</span>}<Icon name="chevronRight" className="go" />
  </button>
}

// Reps left, 0 to 4 or more. On the 10-point scale the same five answers read 10 down to 6.
const LEFT = [0, 1, 2, 3, 4]

/** The part your thumb stays on: the rest that is running, and the one thing to do next. */
function Dock({ c, at, byHand, nextOpen }) {
  const { S, entry, entryIdx, nx } = c
  const timer = useUI(s => s.timer)
  const work = useUI(s => s.work)
  const { addRest, stopRest, pauseRest, resumeRest, finishWorkEarly, stopWork } = useUI()
  const s = at >= 0 ? entry.sets[at] : null
  const warm = s && isWarmupRow(s)
  const rpe = c.kind === 'rpe', f = rpe ? 'rpe' : 'rir'
  const side = s && c.perSide && isSideSet(s) ? (!s.sides.L.done ? 'L' : !s.sides.R.done ? 'R' : null) : null
  const sided = s && c.perSide && isSideSet(s)
  const name = !s ? '' : warm ? t('Warm-up') : t('Set {0}', c.setNumOf(s, at)) + (side ? ', ' + (side === 'L' ? t('Left') : t('Right')) : c.sideTagOf(s) ? ', ' + c.sideTagOf(s) : '')
  const ask = s && !warm && c.mode === 'reps' && asksEffort()
  const back = byHand && nextOpen >= 0 && nextOpen !== at

  const finish = () => {
    if (side) c.onToggleSide(at, side); else c.onToggle(at)
    openSet(entryIdx, null)
  }
  const rate = n => {
    const v = rpe ? 10 - n : n
    if (side) c.setSide(at, side, f, v)
    else if (sided) { c.setSide(at, 'L', f, v); c.setSide(at, 'R', f, v) }
    else c.onField(at, f, v)
    if (side || !s.done) finish()
    else openSet(entryIdx, null)
  }
  const now = s ? (sided ? s.sides.R[f] : s[f]) : null
  const given = now == null ? null : Math.min(4, Math.max(0, rpe ? 10 - now : now))

  let body
  if (work) body = <>
    <div className="dl"><b className="big">{work.left <= 0 && work.overtime ? '+' + clock(-work.left) : clock(work.left)}</b><span className="cap">{work.label}</span></div>
    <div className="nx-duo"><button type="button" className="nx-b2" onClick={stopWork}>{t('Cancel')}</button><button type="button" className="nx-btn" onClick={finishWorkEarly}>{t('Done')}</button></div>
  </>
  else if (!s) body = nx.nextName
    ? <><div className="dl"><b className="cap">{t('{0} done', shortName(exerciseNameFor(c.ex)))}</b></div><button type="button" className="nx-btn" onClick={nx.goNext}>{t('Next: {0}', nx.nextName)}</button></>
    : <><div className="dl"><b>{t('Every set is done')}</b></div><button type="button" className="nx-btn" onClick={() => finishWorkoutSheet({ onDiscard: nx.discard })}>{t('Finish workout')}</button></>
  else if (c.timed && !s.done) body = <>
    <div className="dl"><b>{name}</b><button type="button" onClick={finish}>{t('I timed it myself')}</button></div>
    <button type="button" className="nx-btn" onClick={() => c.onStartTimed(at)}><Icon name="play" />{t('Start {0}', clock(s.sec || 0))}</button>
  </>
  else if (ask) body = <>
    <div className="dl"><b>{s.done && !side ? t('{0} is done. Reps you had left', name) : t('{0} done? Reps you had left', name)}</b>
      {s.done && !side ? <button type="button" onClick={finish}>{t('Not done')}</button> : back ? <Back entry={entry} i={nextOpen} c={c} /> : null}</div>
    <div className="nx-left">{LEFT.map(n => <button key={n} type="button" className={s.done && given === n ? 'on' : ''} aria-pressed={s.done ? given === n : undefined}
      aria-label={n === 4 ? t('Four or more left') : t('{0} left', n)} onClick={() => rate(n)}>{n === 4 ? '4+' : n}</button>)}</div>
  </>
  else body = <>
    <div className="dl"><b>{name}</b>{back && <Back entry={entry} i={nextOpen} c={c} />}</div>
    <button type="button" className="nx-btn" onClick={finish}>{s.done && !side ? t('Mark as not done') : t('{0} done', name)}</button>
  </>

  return <div className={'nx-dock' + (timer && !work ? ' resting' : '')} data-nx-dock>
    {timer && !work && <div className={'nx-rest' + (timer.ready ? ' ready' : '')}>
      <i style={{ width: Math.max(0, Math.min(100, timer.left / timer.total * 100)) + '%' }} />
      <button type="button" onClick={() => addRest(-15)} aria-label={t('15 seconds less')}>−15</button>
      <button type="button" className="tm" onClick={adjustRestSheet} aria-label={(timer.ready ? t('Ready') : clock(timer.left)) + '. ' + t('Change the time left')}>
        <b>{timer.ready ? t('Ready') : clock(timer.left)}</b> <span>{timer.kind === 'switch' ? t('Switch sides') : timer.paused ? t('Paused') : timer.ready ? '' : t('Rest')}</span></button>
      <button type="button" disabled={!timer.ready && timer.left >= REST_MAX} onClick={() => addRest(15)} aria-label={t('15 seconds more')}>+15</button>
      {!timer.ready && <button type="button" onClick={timer.paused ? resumeRest : pauseRest} aria-label={t(timer.paused ? 'Resume' : 'Pause')}><Icon name={timer.paused ? 'play' : 'pause'} /></button>}
      <button type="button" className="sk" onClick={stopRest}>{timer.ready ? t('OK') : t('Skip')}</button>
    </div>}
    <div className="in" key={entryIdx + ':' + at + ':' + (side || '')}>{body}</div>
  </div>
}

const Back = ({ i, entry, c }) => <button type="button" onClick={() => openSet(null, null)}>{t('Back to {0}', isWarmupRow(entry.sets[i]) ? t('Warm-up') : t('Set {0}', c.setNumOf(entry.sets[i], i)))}</button>
