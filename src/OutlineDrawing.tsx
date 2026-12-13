import type { Opening } from './core/house'
import { centreLines, upright, wallText, type PlanLabels, type Shown } from './core/labels'
import { inches } from './core/measurement'
import { OPENING_COLOURS, WALL_COLOUR } from './core/planSvg'
import type { PlanOpening } from './core/openings'
import type { PlanWall, StubBand } from './core/walls'
import { bounds, type Outline } from './core/room'

/**
 * The Room outline and its plan labels, scaled to fit. Plan y points up; SVG y points down, so y is negated.
 * A closed Room's walls and Openings are drawn as bands, as on the Floor Plan; an open Room's Openings as strokes along its Walls.
 */
export function OutlineDrawing({ outline, labels, openings, bands, stubs, show }: {
  outline: Outline; labels: PlanLabels; openings: Opening[]; bands: { walls: PlanWall[]; openings: PlanOpening[] }; stubs: StubBand[]; show: Shown
}) {
  const points = outline.corners.map(c => ({ x: c.x, y: -c.y }))
  const svgPoints = (band: Outline['corners']) => band.map(p => `${p.x},${-p.y}`).join(' ')
  const b = bounds([...points, ...bands.walls.flatMap(w => w.band).map(p => ({ x: p.x, y: -p.y }))])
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
      {bands.walls.map((w, i) => <polygon key={i} className="wall" fill={WALL_COLOUR} points={svgPoints(w.band)} />)}
      {outline.closed ? <polygon className="room" points={d} /> : <polyline points={d} />}
      {stubs.map(s => <polygon key={s.id} className="wall" fill={WALL_COLOUR} points={svgPoints(s.band)} />)}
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
        const band = bands.openings.find(b => b.id === o.id)?.band
        // Beyond the band's outer edge, if there is one, so the width stays clear of the wall.
        const depth = band ? Math.hypot(band[2].x - band[1].x, band[2].y - band[1].y) : 0
        const step = (Math.sign(n.x * (c.x - middle.x) + n.y * (c.y - middle.y)) || 1) * (text * 0.9 + depth)
        return (
          <g key={o.id}>
            {band
              ? <polygon className="opening" fill={OPENING_COLOURS[o.kind].fill} stroke={OPENING_COLOURS[o.kind].stroke} points={svgPoints(band)} />
              : <line className="opening" stroke={OPENING_COLOURS[o.kind].stroke} x1={p.x} y1={p.y} x2={q.x} y2={q.y} strokeWidth={font / 2} />}
            {show.openingLength && (
              <text fontSize={text * 0.8} strokeWidth={text / 5} transform={`translate(${c.x + n.x * step} ${c.y + n.y * step}) rotate(${angle})`}>{inches(o.width)}</text>
            )}
          </g>
        )
      })}
      <g fontSize={text} strokeWidth={text / 4}>
        {labels.walls.map((w, i) => {
          // Step the label inside the Room, clear of any wall or Opening band (or Opening stroke) reaching in from this Wall.
          const rad = (-w.angle * Math.PI) / 180, at = { x: w.at.x, y: -w.at.y }
          const toward = { x: -Math.sin(rad), y: Math.cos(rad) }
          const n = Math.sign(toward.x * (middle.x - at.x) + toward.y * (middle.y - at.y)) < 0 ? { x: -toward.x, y: -toward.y } : toward
          const inward = (p: { x: number; y: number }) => n.x * (p.x - at.x) + n.y * (-p.y - at.y)
          const reach = Math.max(0, ...openings.filter(o => o.wall === i).map(o => {
            const band = bands.openings.find(b => b.id === o.id)?.band
            return band ? Math.max(...band.map(inward)) : font / 4
          }))
          const step = reach + text * 0.7
          return <text key={i} transform={`translate(${at.x + n.x * step} ${at.y + n.y * step}) rotate(${-w.angle})`}>{wallText(i, w.length, show)}</text>
        })}
        {show.wallLength && stubs.map(s => (
          <text key={s.id} fontSize={text * 0.8} transform={`translate(${s.at.x} ${-s.at.y}) rotate(${-s.angle})`}>{inches(s.length)}</text>
        ))}
        <text className="room-label" x={labels.at.x} y={-labels.at.y - ((centre.length - 1) * text * 1.2) / 2}>
          {centre.map(([kind, line], i) => <tspan key={kind} className={kind} x={labels.at.x} dy={i ? text * 1.2 : 0}>{line}</tspan>)}
        </text>
      </g>
    </svg>
  )
}
