import type { Opening } from './core/house'
import { centreLines, upright, wallText, type PlanLabels, type Shown } from './core/labels'
import { inches } from './core/measurement'
import { OPENING_COLOURS } from './core/planSvg'
import { bounds, type Outline } from './core/room'

/** The Room outline and its plan labels, scaled to fit. Plan y points up; SVG y points down, so y is negated. */
export function OutlineDrawing({ outline, labels, openings, show }: { outline: Outline; labels: PlanLabels; openings: Opening[]; show: Shown }) {
  const points = outline.corners.map(c => ({ x: c.x, y: -c.y }))
  const b = bounds(points)
  // Text scales with the Room so it reads the same on any size of Room.
  const font = Math.max(b.maxX - b.minX, b.maxY - b.minY, 60) / 18
  // Only the text follows the text size; the margin grows with it, never shrinks, so edge labels stay in view.
  const text = (font * show.textSize) / 100
  const pad = Math.max(font, text) * 2
  const minX = b.minX - pad, minY = b.minY - pad
  const width = b.maxX - minX + pad, height = b.maxY - minY + pad
  const d = points.map(p => `${p.x},${p.y}`).join(' ')
  const centre = centreLines(labels, show)
  const middle = { x: labels.at.x, y: -labels.at.y }
  return (
    <svg className="outline" viewBox={`${minX} ${minY} ${width} ${height}`} role="img" aria-label="Room outline">
      {outline.closed ? <polygon points={d} /> : <polyline points={d} />}
      {show.startCorner && <circle cx={0} cy={0} r={font / 4} />}
      {openings.map(o => {
        // Each Opening as a thick stroke along its Wall, from its distance to its distance plus width.
        const a = points[o.wall], b = points[(o.wall + 1) % points.length]
        if (!a || !b) return null
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
        const at = (s: number) => ({ x: a.x + ((b.x - a.x) * s) / length, y: a.y + ((b.y - a.y) * s) / length })
        const p = at(o.offset), q = at(o.offset + o.width)
        // The width just outside the Wall, clear of the Wall's own label at its midpoint. Angles here are SVG's: clockwise, y down.
        const angle = -upright((Math.atan2(a.y - b.y, b.x - a.x) * 180) / Math.PI), rad = (angle * Math.PI) / 180
        const n = { x: -Math.sin(rad), y: Math.cos(rad) }, c = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
        const step = (Math.sign(n.x * (c.x - middle.x) + n.y * (c.y - middle.y)) || 1) * text * 0.9
        return (
          <g key={o.id}>
            <line className="opening" stroke={OPENING_COLOURS[o.kind].stroke} x1={p.x} y1={p.y} x2={q.x} y2={q.y} strokeWidth={font / 2} />
            {show.openingLength && (
              <text fontSize={text * 0.8} strokeWidth={text / 5} transform={`translate(${c.x + n.x * step} ${c.y + n.y * step}) rotate(${angle})`}>{inches(o.width)}</text>
            )}
          </g>
        )
      })}
      <g fontSize={text} strokeWidth={text / 4}>
        {labels.walls.map((w, i) => (
          <text key={i} transform={`translate(${w.at.x} ${-w.at.y}) rotate(${-w.angle})`}>{wallText(i, w.length, show)}</text>
        ))}
        <text className="room-label" x={labels.at.x} y={-labels.at.y - ((centre.length - 1) * text * 1.2) / 2}>
          {centre.map(([kind, line], i) => <tspan key={kind} className={kind} x={labels.at.x} dy={i ? text * 1.2 : 0}>{line}</tspan>)}
        </text>
      </g>
    </svg>
  )
}
