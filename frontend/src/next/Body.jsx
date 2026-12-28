import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { figureOf, isCustomEx, gifSrc, imgSrc, isVideoSrc } from '../lib/exercises.js'
import { exerciseNameFor } from '../lib/i18n.js'
import { autoplayMuted, useClipInMemory } from '../components/Media.jsx'
import CustomMedia from '../components/CustomMedia.jsx'
import { hasWorkoutMedia } from '../components/WorkoutThumb.jsx'
import { MUSCLES, MUSCLE_NAME, levelsOf } from '../lib/muscles.js'
import { t } from '../lib/i18n.js'
import { baseOf, bodyOf, demoOf, partOf } from './media.js'
import { PARTS_OF, cropOf, layersOf } from './lib/body-layers.js'

/** Front and back of the figure with the given parts lit: red leads, orange helps. */
export function Body({ layers, width = 128, className = '' }) {
  const figure = useStore(s => figureOf(s.S))
  return <span className={'nx-body ' + className} style={{ width, height: width * 9 / 8 }} aria-hidden="true">
    {bodyOf(layers, figure).map(src => <img key={src} src={src} alt="" draggable={false} decoding="async" />)}
  </span>
}

/**
 * How the exercise looks: our own demo when it has one, else the clip or picture the app already
 * has for it, else the body with its muscles. A tap goes to `onTap` (make it bigger, or open the
 * how-to), never away from the set you are on.
 */
export function Demo({ ex, small, onTap, label }) {
  const figure = useStore(s => figureOf(s.S))
  const own = demoOf(ex.id, figure)
  const kind = own ? 'own' : isCustomEx(ex) && hasWorkoutMedia(ex) ? 'custom' : !isCustomEx(ex) && ex.gif ? 'clip' : 'body'
  const inner = kind === 'own' ? <Moving key={own.clip} clip={own.clip} still={own.still} alt={exerciseNameFor(ex)} />
    : kind === 'clip' ? <Clip key={ex.id + figure} ex={ex} figure={figure} />
      : <Body layers={layersOf(ex)} width={small ? 78 : 170} />
  // A custom exercise's own video has controls of its own, so it is not put inside a button.
  if (kind === 'custom') return <div className={'nx-demo custom' + (small ? ' small' : '')}><CustomMedia ex={ex} compact={small} /></div>
  return <button type="button" className={'nx-demo ' + kind + (small ? ' small' : '')} onClick={onTap} aria-label={label}>{inner}</button>
}

// The still holds the place while the clip downloads, so nothing jumps and a slow connection
// still shows the movement's shape.
function Moving({ clip, still, alt }) {
  const [on, setOn] = useState(false)
  const calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return <>
    <img src={still} alt={alt} draggable={false} style={{ opacity: on ? 0 : 1 }} />
    {!calm && (isVideoSrc(clip)
      ? <video ref={autoplayMuted} src={clip} autoPlay muted loop playsInline disablePictureInPicture aria-hidden="true" onPlaying={() => setOn(true)} onError={() => setOn(false)} style={{ opacity: on ? 1 : 0 }} />
      : <img src={clip} alt="" draggable={false} onLoad={() => setOn(true)} style={{ opacity: on ? 1 : 0 }} />)}
  </>
}

function Clip({ ex, figure }) {
  const src = gifSrc(ex, figure)
  const video = isVideoSrc(src)
  const mem = useClipInMemory(video ? src : null)
  const [bad, setBad] = useState(null)
  if (bad === 'all') return <Body layers={layersOf(ex)} width={150} />
  const still = <img src={imgSrc(ex, figure)} alt={exerciseNameFor(ex)} draggable={false} decoding="async" onError={() => setBad('all')} />
  if (bad || (video && !mem)) return still
  return video
    ? <video ref={autoplayMuted} src={mem} autoPlay muted loop playsInline disablePictureInPicture aria-label={exerciseNameFor(ex)} onError={() => setBad('clip')} />
    : <img src={src} alt={exerciseNameFor(ex)} draggable={false} onError={() => setBad('clip')} />
}

/** A small square cut out of the body where the given parts are: the picture of a workout. */
export function Crop({ layers, size = 54 }) {
  const figure = useStore(s => figureOf(s.S))
  const c = cropOf(layers), w = size / c.w
  return <span className="nx-crop" style={{ width: size, height: size }} aria-hidden="true">
    <span style={{ width: w, height: w * 9 / 8, left: -c.x * w, top: -c.y * w * 9 / 8 }}>{bodyOf(layers, figure).map(src => <img key={src} src={src} alt="" draggable={false} decoding="async" loading="lazy" />)}</span>
  </span>
}

// How a level of 0 to 4 is drawn, per view: [the orange drawing?, how strongly].
const PAINT = {
  work: [null, [0, .34], [0, .56], [0, .78], [0, 1]],
  tired: [null, [1, .4], [1, .75], [1, 1], [0, 1]],
  kept: [null, [1, .3], [1, .5], [1, .75], [1, 1]],
}

/**
 * Today's body map (components/BodyMap.jsx), same props, drawn with the new figure. A tap finds
 * the muscle by the pictures' own shapes, so what lights up is what was touched.
 */
export function BodyMap({ load = {}, thresholds, onMuscle, selected, className = '' }) {
  const figure = useStore(s => figureOf(s.S))
  const levels = levelsOf(load, thresholds)
  const paint = PAINT[/fatigue/.test(className) ? 'tired' : /strength/.test(className) ? 'kept' : 'work']
  const drawn = MUSCLES.flatMap(m => PARTS_OF[m].map(l => {
    const p = selected === m ? [0, 1] : paint[levels[m] || 0]
    return p && { key: l, src: partOf(l, figure, p[0]), o: p[1], sel: selected === m }
  })).filter(Boolean)
  const tap = async e => {
    const r = e.currentTarget.getBoundingClientRect()
    const m = await muscleAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, figure)
    if (m) onMuscle(m)
  }
  return <div className={'nx-map ' + className}>
    <div className="nx-map-in" onClick={onMuscle ? tap : undefined}>
      <img src={baseOf(figure)} alt="" draggable={false} decoding="async" />
      {drawn.map(d => <img key={d.key} src={d.src} alt="" draggable={false} decoding="async" className={d.sel ? 'sel' : ''} style={{ opacity: d.o }} />)}
    </div>
    {onMuscle && <div className="nx-map-keys">{MUSCLES.map(m => <button key={m} type="button" aria-pressed={selected === m} onClick={() => onMuscle(m)}>{t(MUSCLE_NAME[m])}</button>)}</div>}
  </div>
}

// The alpha of every part, read once per figure and kept small: a finger is far wider than a pixel.
const MW = 200, MH = 225
const maps = {}
const shapesOf = figure => maps[figure] ||= Promise.all(MUSCLES.flatMap(m => PARTS_OF[m].map(async l => {
  const img = new Image()
  img.src = partOf(l, figure)
  await img.decode()
  const c = document.createElement('canvas')
  c.width = MW; c.height = MH
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(img, 0, 0, MW, MH)
  return { m, a: g.getImageData(0, 0, MW, MH).data }
})))
async function muscleAt(fx, fy, figure) {
  const shapes = await shapesOf(figure).catch(() => { delete maps[figure]; return [] })
  const x = Math.round(fx * MW), y = Math.round(fy * MH)
  // Straight under the finger first, then the nearest muscle within a fingertip of it.
  for (let r = 0; r <= 9; r += 1.5) {
    for (let k = 0; k < (r ? 12 : 1); k++) {
      const px = Math.round(x + r * Math.cos(k * Math.PI / 6)), py = Math.round(y + r * Math.sin(k * Math.PI / 6))
      if (px < 0 || py < 0 || px >= MW || py >= MH) continue
      const hit = shapes.findLast(s => s.a[(py * MW + px) * 4 + 3] > 90)
      if (hit) return hit.m
    }
  }
  return null
}
