// Room geometry: walk the Walls from the origin, heading east (+x), y up.

export type Turn = 'left' | 'right'

/** A Wall and the 90° Corner at its end. A null length is the blank last Wall, which is calculated. */
export interface Wall {
  length: number | null
  turn: Turn
}

export interface Point { x: number; y: number }

export interface Outline {
  /** Corner positions, starting at the origin. */
  corners: Point[]
  walls: { length: number; calculated: boolean }[]
  closed: boolean
}

export function outline(walls: Wall[]): Outline {
  const corners: Point[] = [{ x: 0, y: 0 }]
  const result: Outline['walls'] = []
  let dx = 1, dy = 0
  let closed = false
  for (const wall of walls) {
    const here = corners[corners.length - 1]
    if (wall.length === null) {
      result.push({ length: round(Math.hypot(here.x, here.y)), calculated: true })
      closed = true
      break
    }
    corners.push({ x: round(here.x + dx * wall.length), y: round(here.y + dy * wall.length) })
    result.push({ length: wall.length, calculated: false })
    ;[dx, dy] = wall.turn === 'left' ? [-dy, dx] : [dy, -dx]
  }
  return { corners, walls: result, closed }
}

const round = (n: number) => Math.round(n * 10) / 10
