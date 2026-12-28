import { useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { effectiveRoutineIds, effectiveRoutines } from '../lib/history.js'
import { todayISO } from '../lib/format.js'
import { isPaused } from '../lib/workout-clock.js'
import { t } from '../lib/i18n.js'
import Icon from '../components/Icon.jsx'
import Elapsed from '../components/Elapsed.jsx'

// Which tab a screen belongs to, so a page two taps deep still shows where you are.
const OF = { home: 'home', checkin: 'home', habits: 'home', oura: 'home', settings: 'home', admin: 'home', library: 'plan', muscles: 'plan', plan: 'plan',
  stats: 'stats', history: 'stats', 'structural-balance': 'stats', 'progress-photos': 'stats', measurements: 'stats', coach: 'coach' }

export default function TabBar({ onStart }) {
  const nav = useNavigate()
  const loc = useLocation()
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  const isGuest = useStore(s => s.isGuest())
  if (!user && !isGuest) return null
  const path = loc.pathname.split('/')[1] || 'home'
  const A = S.active
  const running = !!A && !A.editingWorkoutId && !A.backfill && A.start > 0
  // The same rule as today's button: a planned day starts at once, anything else shows the choices.
  const start = () => {
    if (!A && effectiveRoutines(S, todayISO()).some(r => r.ex.length)) { onStart(effectiveRoutineIds(S, todayISO())); return }
    nav('/workout')
  }
  const tab = (key, icon, label) => <button type="button" className={OF[path] === key ? 'on' : ''} aria-current={OF[path] === key ? 'page' : undefined} onClick={() => nav('/' + key)}><Icon name={icon} /><span>{label}</span></button>
  return <nav id="tabbar" className="nx-tabs" aria-label={t('Main')}>
    {tab('home', 'house', t('Home'))}
    {tab('plan', 'list', t('Plan'))}
    <button type="button" className="go" onClick={start} aria-label={A ? t('Resume') + (isPaused(A) ? ', ' + t('Paused') : '') : undefined}><i><Icon name="play" /></i><span>{running ? <Elapsed session={A} /> : A ? t('Resume') : t('Start')}</span></button>
    {tab('stats', 'chartLine', t('Progress'))}
    {tab('coach', 'chat', t('Coach'))}
  </nav>
}
