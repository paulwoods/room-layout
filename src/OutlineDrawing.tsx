import type { Opening } from './core/house'
import type { PlanLabels } from './core/labels'
import { inches } from './core/measurement'
import { OPENING_COLOURS } from './core/planSvg'
import { bounds, type Outline } from './core/room'

/** The Room outline and its plan labels, scaled to fit. Plan y points up; SVG y points down, so y is negated. */
export function OutlineDrawing({ outline, labels, openings }: { outline: Outline; labels: PlanLabels; openings: Opening[] }) {
  const points = outline.corners.map(c => ({ x: c.x, y: -c.y }))
  const b = bounds(points)
  // Text scales with the Room so it reads the same on any size of Room.
  const font = Math.max(b.maxX - b.minX, b.maxY - b.minY, 60) / 18
  const pad = font * 2
  const minX = b.minX - pad, minY = b.minY - pad
  const width = b.maxX - minX + pad, height = b.maxY - minY + pad
  const d = points.map(p => `${p.x},${p.y}`).join(' ')
  const centre = [labels.name, labels.area !== null && `${labels.area.toFixed(1)} sq ft`, labels.ceilingHeight && `Ceiling ${inches(labels.ceilingHeight)}`].filter(Boolean)
  return (
    <svg className="outline" viewBox={`${minX} ${minY} ${width} ${height}`} role="img" aria-label="Room outline">
      {outline.closed ? <polygon points={d} /> : <polyline points={d} />}
      <circle cx={0} cy={0} r={font / 4} />
      {openings.map(o => {
        // Each Opening as a thick stroke along its Wall, from its distance to its distance plus width.
        const a = points[o.wall], b = points[(o.wall + 1) % points.length]
        if (!a || !b) return null
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
        const at = (s: number) => ({ x: a.x + ((b.x - a.x) * s) / length, y: a.y + ((b.y - a.y) * s) / length })
        const p = at(o.offset), q = at(o.offset + o.width)
        return <line key={o.id} className="opening" stroke={OPENING_COLOURS[o.kind].stroke} x1={p.x} y1={p.y} x2={q.x} y2={q.y} strokeWidth={font / 2} />
      })}
      <g fontSize={font} strokeWidth={font / 4}>
        {labels.walls.map((w, i) => (
          <text key={i} transform={`translate(${w.at.x} ${-w.at.y}) rotate(${-w.angle})`}>{`${i + 1}) ${inches(w.length)}`}</text>
        ))}
        <text className="room-label" x={labels.at.x} y={-labels.at.y - ((centre.length - 1) * font * 1.2) / 2}>
          {centre.map((line, i) => <tspan key={i} x={labels.at.x} dy={i ? font * 1.2 : 0}>{line}</tspan>)}
        </text>
      </g>
    </svg>
  )
}
