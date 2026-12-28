// The new app's own pictures: the body with its muscles (our render of MakeHuman's CC0 figure)
// and the moving demos made with it. A demo is found by its file name, `<exercise id>-man` or
// `-woman`, with a `-still.webp` beside each, so a new one needs no code. The moving file may be an
// animated picture (.avif, .webp) or a film (.mov); what cannot play it shows the still. `ids.json`
// lets a near-identical exercise borrow one.
import ids from './media/demos/ids.json'

const files = glob => Object.fromEntries(Object.entries(glob).map(([p, url]) => [p.split('/').pop().replace(/\.\w+$/, ''), url]))
const DEMO = files(import.meta.glob('./media/demos/*.{webp,avif,mov}', { eager: true, query: '?url', import: 'default' }))
const BODY = files(import.meta.glob('./media/body/*.webp', { eager: true, query: '?url', import: 'default' }))

const person = figure => (figure === 'female' ? 'woman' : 'man')

/** { clip, still } of our own demo for an exercise, or null when there is none yet. */
export function demoOf(id, figure) {
  const key = (DEMO[id + '-man'] ? id : ids[id]) + '-' + person(figure)
  return DEMO[key] ? { clip: DEMO[key], still: DEMO[key + '-still'] || DEMO[key] } : null
}

/** The layers to stack for a body: the figure, then helping parts, then main ones on top. */
export const bodyOf = ({ main = [], help = [] }, figure) => {
  const p = person(figure)
  return [BODY[p + '-base'], ...help.map(l => BODY[`${p}-${l}2`]), ...main.map(l => BODY[`${p}-${l}`])].filter(Boolean)
}

/** One part's picture: `help` gives the orange drawing, otherwise the red one. */
export const partOf = (layer, figure, help) => BODY[`${person(figure)}-${layer}${help ? '2' : ''}`]
export const baseOf = figure => BODY[person(figure) + '-base']
