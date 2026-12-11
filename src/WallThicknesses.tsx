import { parseMeasurement } from './core/measurement'
import type { WallRow } from './core/walls'

/** A Room's Wall thicknesses, one row per Wall, with a box above them that sets every External Wall at once. */
export function WallThicknesses({ rows, onWall, onAllExternal }: {
  rows: WallRow[]
  onWall: (wall: number, thickness: number) => void
  onAllExternal: (thickness: number) => void
}) {
  return (
    <ol className="walls">
      {rows.some(row => row.kinds.every(k => k === 'external')) && (
        <li>
          <span className="n" />
          <span className="kind">All External Walls</span>
          <input
            aria-label="All External Walls thickness in inches"
            className="thickness"
            inputMode="decimal"
            placeholder="inches"
            onBlur={e => {
              const text = e.target.value.trim()
              const thickness = parseMeasurement(text)
              e.target.setAttribute('aria-invalid', String(text !== '' && thickness === null))
              if (thickness === null) return
              onAllExternal(thickness)
              e.target.value = ''
            }}
          />
        </li>
      )}
      {rows.map(row => (
        // Keyed by thickness too, so the box shows a value set from elsewhere: the box above, or an undo.
        <li key={`${row.wall}-${row.thickness}`}>
          <span className="n">{row.wall + 1}</span>
          <span className="kind">{row.kinds.map(k => (k === 'shared' ? 'Shared Wall' : 'External Wall')).join(' · ')}</span>
          <input
            className="thickness"
            inputMode="decimal"
            aria-label={`Wall ${row.wall + 1} thickness in inches`}
            defaultValue={row.thickness}
            onBlur={e => {
              const thickness = parseMeasurement(e.target.value)
              e.target.setAttribute('aria-invalid', String(thickness === null))
              if (thickness !== null && thickness !== row.thickness) onWall(row.wall, thickness)
            }}
          />
        </li>
      ))}
    </ol>
  )
}
