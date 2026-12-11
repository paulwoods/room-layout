import { useEffect, useState } from 'react'
import { ALL_SHOWN, type Shown } from './core/labels'
import { OPENING_COLOURS, WALL_COLOURS } from './core/planSvg'

const KEY = 'room-layout:shown-labels'
const NAMES: Record<Exclude<keyof Shown, 'textSize'>, string> = {
  name: 'Name', area: 'Sq ft', ceiling: 'Ceiling', wallNumber: 'Wall #', wallLength: 'Wall length', openingLength: 'Opening length', startCorner: 'Start dot', legend: 'Legend',
}

/** Which labels the drawings show, remembered in this browser for every House. */
export function useShown() {
  const [show, setShow] = useState<Shown>(() => ({ ...ALL_SHOWN, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }))
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(show)), [show])
  return [show, setShow] as const
}

const OPENING_NAMES = { door: 'Door', window: 'Window', archway: 'Archway', fireplace: 'Fireplace' }

/** The row of label toggles and text size above a drawing, then the colour legend when shown. With walls, the drawing has wall bands and filled Opening bands; without, as in an open Room, Openings are plain strokes. */
export function ShowLabels({ show, onChange, walls = false }: { show: Shown; onChange: (show: Shown) => void; walls?: boolean }) {
  const swatches = [
    ...(Object.keys(OPENING_NAMES) as (keyof typeof OPENING_NAMES)[]).map(k =>
      [OPENING_NAMES[k], walls ? OPENING_COLOURS[k].fill : OPENING_COLOURS[k].stroke, OPENING_COLOURS[k].stroke] as const),
    ...(walls ? [['External Wall', WALL_COLOURS.external, WALL_COLOURS.external], ['Shared / Stub Wall', WALL_COLOURS.shared, WALL_COLOURS.shared]] as const : []),
  ]
  return (
    <>
    <div className="show-labels" role="group" aria-label="Labels to show">
      {(Object.keys(NAMES) as (keyof typeof NAMES)[]).map(k => (
        <label key={k}>
          <input type="checkbox" checked={show[k]} onChange={e => onChange({ ...show, [k]: e.target.checked })} />
          {NAMES[k]}
        </label>
      ))}
      <span className="text-size">
        <button aria-label="Smaller text" disabled={show.textSize <= 10} onClick={() => onChange({ ...show, textSize: show.textSize - 10 })}>A−</button>
        <output aria-label="Text size">{show.textSize}%</output>
        <button aria-label="Larger text" disabled={show.textSize >= 200} onClick={() => onChange({ ...show, textSize: show.textSize + 10 })}>A+</button>
      </span>
    </div>
    {show.legend && (
      <ul className="legend" aria-label="Colour legend">
        {swatches.map(([name, fill, stroke]) => <li key={name}><span style={{ background: fill, borderColor: stroke }} />{name}</li>)}
      </ul>
    )}
    </>
  )
}
