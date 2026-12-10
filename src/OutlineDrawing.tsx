import type { Outline } from './core/room'

/** The Room outline, scaled to fit. Plan y points up; SVG y points down, so y is negated. */
export function OutlineDrawing({ outline }: { outline: Outline }) {
  const points = outline.corners.map(c => ({ x: c.x, y: -c.y }))
  const xs = points.map(p => p.x), ys = points.map(p => p.y)
  const pad = 12
  const minX = Math.min(...xs) - pad, minY = Math.min(...ys) - pad
  const width = Math.max(...xs) - minX + pad, height = Math.max(...ys) - minY + pad
  const d = points.map(p => `${p.x},${p.y}`).join(' ')
  return (
    <svg className="outline" viewBox={`${minX} ${minY} ${width} ${height}`} role="img" aria-label="Room outline">
      {outline.closed ? <polygon points={d} /> : <polyline points={d} />}
      <circle cx={0} cy={0} r={3} />
    </svg>
  )
}
