import { useState } from 'react'
import { t } from '../lib/i18n.js'
import { appleTouchDevice } from '../lib/sound.js'
import { appleHealthOn, setAppleHealthOn, SHORTCUT_NAME } from '../lib/apple-health.js'
import { useUI } from '../store/useUI.js'
import { Section, Row, Switch } from './ui.jsx'

// The shortcut, action by action. Names in quotes are Apple's, as the Shortcuts app shows them.
const steps = () => [
  t('In Apple’s Shortcuts app, make a shortcut called exactly “{0}”. If you have one already, empty it.', SHORTCUT_NAME),
  t('Add “Get Dictionary from Input” and give it the Shortcut Input.'),
  t('Add “Get Dictionary Value” and type “{0}” as the key.', 'start'),
  t('Add “Get Dates from Input”. It should read the value from the step before.'),
  t('Add “Get Dictionary Value” again, from the Dictionary of step 2, and type “{0}” as the key.', 'minutes'),
  t('Add “Log Workout”. Pick a strength training type, set Date to the Dates, Duration to the value of step 5 in minutes, and Calories and Distance to 0.'),
  t('Finish a workout in Gymly. Shortcuts opens by itself; check the time and length in the Health app.'),
]

function SetupSheet({ close }) {
  return <div data-apple-health-setup>
    <h3 style={{ marginBottom: 6 }}>{t('Set up the shortcut')}</h3>
    <div className="muted small" style={{ marginBottom: 10 }}>{t('Once, on this iPhone. Gymly fills in the start and the length each time.')}</div>
    <ol style={{ margin: '0 0 14px', paddingInlineStart: 22, lineHeight: 1.5 }}>
      {steps().map((s, i) => <li key={i} style={{ marginBottom: 8 }}>{s}</li>)}
    </ol>
    <div className="small dim" style={{ marginBottom: 14 }}>{t('Using Oura or Whoop? In the Health app, let them read Workouts but not write them, or the same session can show up more than once.')}</div>
    <button className="btn" onClick={close}>{t('Done')}</button>
  </div>
}

/* Settings → Data & backup → Apple Health, on an iPhone or iPad in the web app: whether Finish
   sends the workout, and how to make the shortcut it opens (lib/apple-health.js). */
export default function AppleHealthCard() {
  const [on, setOn] = useState(appleHealthOn)
  if (!appleTouchDevice()) return null
  const setup = () => useUI.getState().openSheet(close => <SetupSheet close={close} />)
  const toggle = v => {
    if (!setAppleHealthOn(v)) { useUI.getState().toast(t('This browser does not let Gymly save that')); return }
    setOn(v)
    if (v) setup()
  }
  return <Section title={t('Apple Health')}
    footer={on ? t('Strength workouts go when you finish them; Shortcuts opens for a moment. One logged for an earlier day, or finished before this was on, has a button instead.') : null}>
    <Row icon="heart" iconTint="var(--red)" title={t('Send to Apple Health')}
      subtitle={t('When you finish a workout, through a shortcut on this iPhone.')}>
      <Switch checked={on} aria-label={t('Send to Apple Health')} onChange={toggle} />
    </Row>
    {on && <Row icon="list" iconTint="var(--blue)" title={t('Set up the shortcut')} accessory="chevron" onClick={setup} />}
  </Section>
}
