import { useEffect, useState } from 'react'
import { ALL_SHOWN, type Shown } from './core/labels'

const KEY = 'room-layout:shown-labels'
const NAMES: Record<keyof Shown, string> = {
  name: 'Name', area: 'Sq ft', ceiling: 'Ceiling', wallNumber: 'Wall #', wallLength: 'Wall length', openingLength: 'Opening length',
}

/** Which labels the drawings show, remembered in this browser for every House. */
export function useShown() {
  const [show, setShow] = useState<Shown>(() => ({ ...ALL_SHOWN, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }))
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(show)), [show])
  return [show, setShow] as const
}

/** The row of label toggles above a drawing. */
export function ShowLabels({ show, onChange }: { show: Shown; onChange: (show: Shown) => void }) {
  return (
    <div className="show-labels" role="group" aria-label="Labels to show">
      {(Object.keys(NAMES) as (keyof Shown)[]).map(k => (
        <label key={k}>
          <input type="checkbox" checked={show[k]} onChange={e => onChange({ ...show, [k]: e.target.checked })} />
          {NAMES[k]}
        </label>
      ))}
    </div>
  )
}
