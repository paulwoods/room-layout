import type { PlanLabels } from './core/house'
import type { Outline } from './core/room'

const inches = (n: number) => `${n.toFixed(1)}″`

/** The Room outline and its plan labels, scaled to fit. Plan y points up; SVG y points down, so y is negated. */
export function OutlineDrawing({ outline, labels }: { outline: Outline; labels: PlanLabels }) {
  const points = outline.corners.map(c => ({ x: c.x, y: -c.y }))
  const xs = points.map(p => p.x), ys = points.map(p => p.y)
  // Text scales with the Room so it reads the same on any size of Room.
  const font = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 60) / 18
  const pad = font * 2
  const minX = Math.min(...xs) - pad, minY = Math.min(...ys) - pad
  const width = Math.max(...xs) - minX + pad, height = Math.max(...ys) - minY + pad
  const d = points.map(p => `${p.x},${p.y}`).join(' ')
  const centre = [labels.name, labels.area !== null && `${labels.area.toFixed(1)} sq ft`, labels.ceilingHeight && `Ceiling ${inches(labels.ceilingHeight)}`].filter(Boolean)
  return (
    <svg className="outline" viewBox={`${minX} ${minY} ${width} ${height}`} role="img" aria-label="Room outline">
      {outline.closed ? <polygon points={d} /> : <polyline points={d} />}
      <circle cx={0} cy={0} r={font / 4} />
      <g fontSize={font} strokeWidth={font / 4}>
        {labels.walls.map((w, i) => (
          <text key={i} transform={`translate(${w.at.x} ${-w.at.y}) rotate(${-w.angle})`}>{inches(w.length)}</text>
        ))}
        <text className="room-label" x={labels.at.x} y={-labels.at.y - ((centre.length - 1) * font * 1.2) / 2}>
          {centre.map((line, i) => <tspan key={i} x={labels.at.x} dy={i ? font * 1.2 : 0}>{line}</tspan>)}
        </text>
      </g>
    </svg>
  )
}
