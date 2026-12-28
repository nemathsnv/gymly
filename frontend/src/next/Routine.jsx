import { useStore } from '../store/useStore.js'
import { exLine, isBw, isPerSide, modeOf } from '../lib/history.js'
import { policyFor } from '../lib/progression.js'
import { normalizeRepRange } from '../lib/rep-range.js'
import { isPyramid } from '../lib/pyramid.js'
import { speedUnitOf } from '../lib/speed.js'
import { exerciseNameText } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import { exerciseDetailSheet } from '../sheets.jsx'
import { Stepper } from '../components/ui.jsx'
import Icon from '../components/Icon.jsx'
import { Crop } from './Body.jsx'
import { layersOf } from './lib/body-layers.js'

/** "18 sets, about 50 min": three minutes a set, rests and changing over included. */
export function routineLine(r) {
  let sets = 0, min = 0
  for (const e of r.ex) {
    const n = Math.max(1, e.sets || 1) * (modeOf(e) === 'time' && isPerSide(e) ? 2 : 1)
    sets += n
    min += modeOf(e) === 'cardio' ? n * (e.min || 20) : n * 2.6
  }
  return sets === 1 ? t('1 set') : t('{0} sets, about {1} min', sets, Math.max(5, Math.round(min / 5) * 5))
}

/**
 * The few numbers of a planned exercise that change often, on the page itself. What they write is
 * what the full settings sheet would write; a plan those numbers alone don't describe (a pyramid,
 * rest-pause) only offers the sheet.
 */
function Quick({ e, r, unit, set }) {
  const mode = modeOf(e)
  if (mode === 'cardio') return <>
    <Num label={t('Intervals')} v={e.sets} min={1} on={v => set(x => { x.sets = v })} />
    <Num label={t('Minutes')} v={e.min || 20} min={1} on={v => set(x => { x.min = v })} />
  </>
  const pyramid = mode === 'reps' && isPyramid({ ...e, mode })
  if (pyramid) return null
  const stride = isPerSide(e) ? 2 : 1
  const policy = policyFor(e, r, mode)
  const ranged = mode === 'reps' && (policy === 'double' || policy === 'triple')
  const range = ranged ? normalizeRepRange(e.reps, e.repsMin, stride) : null
  const weight = !isBw(e)
  return <>
    {e.intensifier?.type !== 'restpause' && <Num label={t('Sets')} v={e.sets} min={1} on={v => set(x => { x.sets = v; if (x.setsMax && x.setsMax <= v) delete x.setsMax })} />}
    {mode === 'time' && <Num label={t('Seconds')} v={e.sec || 45} step={5} min={5} on={v => set(x => { x.sec = v })} />}
    {mode === 'reps' && !ranged && <Num label={t('Reps')} v={e.reps} step={stride} min={stride} on={v => set(x => { x.reps = v; if (x.repsMax && x.repsMax < v) x.repsMax = v })} />}
    {ranged && <>
      <Num label={t('Lowest reps')} v={range.repsMin} step={stride} min={stride} on={v => set(x => { Object.assign(x, normalizeRepRange(Math.max(range.reps, v), v, stride)) })} />
      <Num label={t('Highest reps')} v={range.reps} step={stride} min={range.repsMin} on={v => set(x => { Object.assign(x, normalizeRepRange(v, range.repsMin, stride)) })} />
    </>}
    {weight && <Num label={t('Weight ({0})', unit)} v={e.weight || 0} step={2.5} decimal on={v => set(x => { x.weight = v })} />}
  </>
}
const Num = ({ label, v, step = 1, min = 0, decimal = false, on }) => <div className="nx-num"><span>{label}</span>
  <Stepper className="nx-stp" ariaLabel={label} value={v} step={step} min={min} decimal={decimal} onChange={x => on(decimal ? x : Math.max(min, Math.round(x)))} /></div>

/** One exercise of a routine: closed it is a line, open it has its numbers and what you can do with it. */
export function RoutineRow({ e, ex, r, i, ss, warn, open, onOpen, set, more, link, linked, up, down, replace, remove }) {
  const S = useStore(s => s.S)
  return <div className={'nx-rex' + (open ? ' open' : '') + (ss ? ' in-ss' : '')}>
    <div className="top">
      <span className="routine-grip" data-drag-handle aria-hidden="true"><Icon name="grip" /></span>
      <button type="button" className="hit" data-row-open aria-expanded={open} onClick={onOpen}>
        <Crop layers={layersOf(ex)} />
        <span className="g"><b>{ss && <i>{ss}</i>}{exerciseNameText(ex)}</b><span>{exLine(e, S.unit, speedUnitOf(S))}</span>
          {e.note && <span className="note">{e.note}</span>}
          {warn && <span className="warn"><Icon name="warning" />{warn}</span>}</span>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} className="go" />
      </button>
    </div>
    {open && <div className="in" data-nodrag>
      <Quick e={e} r={r} unit={S.unit} set={set} />
      <div className="acts">
        <button type="button" onClick={() => exerciseDetailSheet(ex)}>{t('How to')}</button>
        <button type="button" disabled={!up} onClick={up || undefined}>{t('Move up')}</button>
        <button type="button" disabled={!down} onClick={down || undefined}>{t('Move down')}</button>
        <button type="button" onClick={replace}>{t('Replace')}</button>
        {i > 0 && <button type="button" onClick={link}>{linked ? t('Unlink') : t('Superset')}</button>}
        <button type="button" onClick={remove}>{t('Remove')}</button>
      </div>
      <button type="button" className="all" onClick={more}>{t('Rest, warm-ups, adding weight and more')}</button>
    </div>}
  </div>
}

/** Which row is open; opening one closes the one before it. */
