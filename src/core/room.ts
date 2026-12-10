// Room geometry: walk the Walls from the origin, heading east (+x), y up.

export type Turn = 'left' | 'right'

/** How a Room's outline is finished: still being measured, closed by a calculated last Wall, or every Wall measured. */
export type Closure = 'open' | 'calculated' | 'measured'

/** A Wall and the Corner at its end, which turns left or right. */
export interface Wall {
  length: number
  turn: Turn
  /** The Corner's measured angle between this Wall and the next, in degrees; 90 when not measured. */
  angle?: number
}

export interface Point { x: number; y: number }

export interface Outline {
  /** Corner positions, starting at the origin. */
  corners: Point[]
  walls: { length: number; calculated: boolean }[]
  closed: boolean
  /** How far a measured Room's walk ends from its start, before the correction closes it. */
  closureGap?: number
}

export function outline(walls: Wall[], closure: Closure): Outline {
  // Walk the Walls unrounded; round only what is returned.
  const walk: Point[] = [{ x: 0, y: 0 }]
  let heading = 0 // degrees, anticlockwise from east
  for (const wall of walls) {
    const here = walk[walk.length - 1]
    const rad = (heading * Math.PI) / 180
    walk.push({ x: here.x + Math.cos(rad) * wall.length, y: here.y + Math.sin(rad) * wall.length })
    // A Corner of angle A between two Walls changes the heading by 180 - A.
    const turn = 180 - (wall.angle ?? 90)
    heading += wall.turn === 'left' ? turn : -turn
  }
  const entered = walls.map(w => ({ length: w.length, calculated: false }))
  const end = walk[walk.length - 1]

  if (closure === 'calculated') {
    return { corners: walk.map(roundPoint), walls: [...entered, { length: round(Math.hypot(end.x, end.y)), calculated: true }], closed: true }
  }
  if (closure === 'measured') {
    // Compass rule: shift each Corner back by the share of the gap matching the length walked so far.
    const total = walls.reduce((sum, w) => sum + w.length, 0)
    let walked = 0
    const corners = walk.slice(0, -1).map((p, i) => {
      if (i > 0) walked += walls[i - 1].length
      return roundPoint({ x: p.x - (end.x * walked) / total, y: p.y - (end.y * walked) / total })
    })
    return { corners, walls: entered, closed: true, closureGap: round(Math.hypot(end.x, end.y)) }
  }
  return { corners: walk.map(roundPoint), walls: entered, closed: false }
}

export const round = (n: number) => Math.round(n * 10) / 10 || 0 // `|| 0` turns -0 from trig noise into 0
export const roundPoint = (p: Point): Point => ({ x: round(p.x), y: round(p.y) })

/** Add two points, k multiples of q. */
export const plus = (p: Point, q: Point, k = 1): Point => ({ x: p.x + q.x * k, y: p.y + q.y * k })

/** Dot product of two points. */
export const dot = (p: Point, q: Point) => p.x * q.x + p.y * q.y

/** How many Walls an Opening or thickness override can name: every Wall of the outline, including a calculated last Wall. */
export const wallCount = (walls: Wall[], closure: Closure) => outline(walls, closure).walls.length

/** The ways a Room's Walls can close: a calculated last Wall needs at least two Walls and a walk that doesn't already return to the first Corner; measuring every Wall needs three. */
export function closings(walls: Wall[]): Array<'calculated' | 'measured'> {
  const out: Array<'calculated' | 'measured'> = []
  const end = outline(walls, 'open').corners.at(-1)!
  if (walls.length >= 2 && !(end.x === 0 && end.y === 0)) out.push('calculated')
  if (walls.length >= 3) out.push('measured')
  return out
}

/** A Closure Gap above this many inches is worth re-measuring. Tune on real Rooms. */
export const CLOSURE_GAP_LIMIT = 1

/** The box around some points. */
export function bounds(points: Point[]) {
  const xs = points.map(p => p.x), ys = points.map(p => p.y)
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}
