// Plan labels: the text a Room shows on the Floor Plan, in the Room's own coordinates.
import type { Room } from './house'
import { inches } from './measurement'
import { outline, round, roundPoint, type Point } from './room'

/**
 * Which labels a drawing shows, and their text size as a percentage of the drawing's own.
 * The drawings on screen, and the SVG and PDF downloads, follow the controls above them; the DXF shows everything.
 */
export interface Shown { name: boolean; area: boolean; ceiling: boolean; wallNumber: boolean; wallLength: boolean; openingLength: boolean; startCorner: boolean; legend: boolean; textSize: number }
export const ALL_SHOWN: Shown = { name: true, area: true, ceiling: true, wallNumber: true, wallLength: true, openingLength: true, startCorner: true, legend: true, textSize: 100 }

/** Wall `i`'s label: `3) 12.0″`, `12.0″`, `3`, or empty. */
export const wallText = (i: number, length: number, show: Shown) =>
  [show.wallNumber && `${i + 1}${show.wallLength ? ')' : ''}`, show.wallLength && inches(length)].filter(Boolean).join(' ')

/** The lines at a Room's centre, top to bottom, each with what it is. */
export const centreLines = (labels: PlanLabels, show: Shown) =>
  ([
    ['name', show.name && labels.name],
    ['area', show.area && labels.area !== null && `${labels.area.toFixed(1)} sq ft`],
    ['ceiling', show.ceiling && labels.ceilingHeight !== undefined && `Ceiling ${inches(labels.ceilingHeight)}`],
  ] as const).filter((line): line is [typeof line[0], string] => !!line[1])

export interface PlanLabels {
  name: string
  /** Where the name, area and ceiling height sit: the outline's centroid. */
  at: Point
  /** Floor area in square feet to a tenth; null while the Room is open. */
  area: number | null
  ceilingHeight?: number
  /** Each Wall's length at its midpoint, with the text angle (degrees anticlockwise) kept upright: -90 < angle <= 90. */
  walls: { length: number; at: Point; angle: number }[]
}

/** Keep text upright: an angle in degrees anticlockwise, turned to -90 < angle <= 90. */
export function upright(angle: number) {
  let a = ((angle % 360) + 360) % 360
  if (a > 90) a -= 180
  if (a > 90) a -= 180
  return round(a)
}

/** The labels a Room shows on the plan, in the Room's own coordinates. */
export function planLabels(room: Room): PlanLabels {
  const shape = outline(room.walls, room.closure)
  const c = shape.corners
  const next = (i: number) => c[(i + 1) % c.length]
  // Shoelace sums for area and centroid.
  let twiceArea = 0, cx = 0, cy = 0
  c.forEach((a, i) => {
    const b = next(i), cross = a.x * b.y - b.x * a.y
    twiceArea += cross
    cx += (a.x + b.x) * cross
    cy += (a.y + b.y) * cross
  })
  // ponytail: the centroid can fall outside a strongly concave Room (a U shape); use a pole of inaccessibility if that bites.
  const at = shape.closed && twiceArea
    ? { x: cx / (3 * twiceArea), y: cy / (3 * twiceArea) }
    : { x: c.reduce((s, p) => s + p.x, 0) / c.length, y: c.reduce((s, p) => s + p.y, 0) / c.length }
  return {
    name: room.name,
    at: roundPoint(at),
    area: shape.closed ? round(Math.abs(twiceArea) / 2 / 144) : null,
    ceilingHeight: room.ceilingHeight,
    walls: shape.walls.map((w, i) => {
      const a = c[i], b = next(i)
      const angle = upright((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI)
      return { length: w.length, at: roundPoint({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), angle }
    }),
  }
}
