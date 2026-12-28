import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { figureOf, isCustomEx, gifSrc, imgSrc, isVideoSrc } from '../lib/exercises.js'
import { exerciseNameFor } from '../lib/i18n.js'
import { autoplayMuted, useClipInMemory } from '../components/Media.jsx'
import CustomMedia from '../components/CustomMedia.jsx'
import { hasWorkoutMedia } from '../components/WorkoutThumb.jsx'
import { bodyOf, demoOf } from './media.js'
import { layersOf } from './lib/body-layers.js'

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
    {!calm && <img src={clip} alt="" draggable={false} onLoad={() => setOn(true)} style={{ opacity: on ? 1 : 0 }} />}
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
