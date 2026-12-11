import { useEffect, useState } from 'react'
import { ALL_SHOWN, type Shown } from './core/labels'

const KEY = 'room-layout:shown-labels'
const NAMES: Record<Exclude<keyof Shown, 'textSize'>, string> = {
  name: 'Name', area: 'Sq ft', ceiling: 'Ceiling', wallNumber: 'Wall #', wallLength: 'Wall length', openingLength: 'Opening length', startCorner: 'Start dot',
}

/** Which labels the drawings show, remembered in this browser for every House. */
export function useShown() {
  const [show, setShow] = useState<Shown>(() => ({ ...ALL_SHOWN, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }))
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(show)), [show])
  return [show, setShow] as const
}

/** The row of label toggles and text size above a drawing. */
export function ShowLabels({ show, onChange }: { show: Shown; onChange: (show: Shown) => void }) {
  return (
    <div className="show-labels" role="group" aria-label="Labels to show">
      {(Object.keys(NAMES) as (keyof typeof NAMES)[]).map(k => (
        <label key={k}>
          <input type="checkbox" checked={show[k]} onChange={e => onChange({ ...show, [k]: e.target.checked })} />
          {NAMES[k]}
        </label>
      ))}
      <span className="text-size">
        <button aria-label="Smaller text" disabled={show.textSize <= 50} onClick={() => onChange({ ...show, textSize: show.textSize - 10 })}>A−</button>
        <output aria-label="Text size">{show.textSize}%</output>
        <button aria-label="Larger text" disabled={show.textSize >= 200} onClick={() => onChange({ ...show, textSize: show.textSize + 10 })}>A+</button>
      </span>
    </div>
  )
}
