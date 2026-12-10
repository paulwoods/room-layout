// Walls: a Room's Wall list with its index-keyed data, and the physical walls a Floor Plan draws.
import { changeFloor, changeRoom, floorOf, planOutline, type Floor, type Placement, type Room, type House } from './house'
import { dot, plus, round, roundPoint, type Point, type Wall } from './room'

export const SHARED_WALL = 4.5
export const EXTERNAL_WALL = 6.5
/** A dropped Room's Wall closer than this many inches to a facing neighbour's Wall snaps to it. Tune on real Floor Plans. */
export const NEIGHBOUR_DISTANCE = 18
/** Facing Walls are a Shared Wall only up to this many inches apart, the thickest plausible interior wall; further apart, each is an External Wall. */
export const SHARED_WALL_MAX = 12

/** One Wall of a closed Room in plan coordinates, with its outward unit normal. */
export interface Face { wall: number; a: Point; b: Point; n: Point }

export function faces(room: Room): Face[] {
  const shape = planOutline(room)
  if (!shape.closed) return []
  const c = shape.corners
  const next = (i: number) => c[(i + 1) % c.length]
  // Anticlockwise outlines have the outside on their right; clockwise ones on their left.
  const side = c.reduce((s, a, i) => s + a.x * next(i).y - next(i).x * a.y, 0) < 0 ? -1 : 1
  return c.map((a, i) => {
    const b = next(i), length = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return { wall: i, a, b, n: { x: (side * (b.y - a.y)) / length, y: (-side * (b.x - a.x)) / length } }
  })
}

/** How far Wall f sits outside neighbour Wall g, and the stretch along f where they overlap; null unless they face each other. */
function facing(f: Face, g: Face) {
  if (dot(f.n, g.n) > -0.999) return null
  const t = { x: -f.n.y, y: f.n.x }
  const [f0, f1] = [dot(f.a, t), dot(f.b, t)].sort((p, q) => p - q)
  const [g0, g1] = [dot(g.a, t), dot(g.b, t)].sort((p, q) => p - q)
  const from = Math.max(f0, g0), to = Math.min(f1, g1)
  return to > from ? { gap: dot(plus(f.a, g.a, -1), g.n), from, to, t } : null
}

/** Wall f and neighbour Wall g as a Shared Wall: facing, and a plausible wall thickness apart. */
export function sharing(f: Face, g: Face) {
  const m = facing(f, g)
  return m && m.gap > 0 && m.gap <= SHARED_WALL_MAX ? m : null
}

const neighbourFaces = (floor: Floor, room: Room) =>
  floor.rooms.filter(r => r.id !== room.id).flatMap(other => faces(other).map(g => ({ other, g })))

/** The point the given distance along a Wall from its starting Corner. */
export const along = (f: Face, s: number) => plus(f.a, plus(f.b, f.a, -1), s / Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y))

// ponytail: snaps along one axis only, to the best-matching pair of Walls; a Room dropped into a corner between two neighbours needs a second drag.
function snap(floor: Floor, room: Room): Placement {
  let best: { miss: number; shift: number; n: Point } | null = null
  for (const f of faces(room)) {
    for (const { other, g } of neighbourFaces(floor, room)) {
      const m = facing(f, g)
      if (!m || Math.abs(m.gap) > NEIGHBOUR_DISTANCE) continue
      const thickness = room.wallThickness?.[f.wall] ?? other.wallThickness?.[g.wall] ?? SHARED_WALL
      const miss = Math.abs(thickness - m.gap)
      if (!best || miss < best.miss) best = { miss, shift: thickness - m.gap, n: g.n }
    }
  }
  return best ? { ...room.placement, ...plus(room.placement, best.n, best.shift) } : room.placement
}

/** Drop a Room with its first Corner at (x, y), snapped to a nearby neighbour's Wall if there is one. */
export function moveRoom(house: House, roomId: string, x: number, y: number): House {
  const floor = floorOf(house, roomId)
  const room = floor.rooms.find(r => r.id === roomId)!
  const at = snap(floor, { ...room, placement: { ...room.placement, x, y } })
  return changeRoom(house, roomId, r => ({ ...r, placement: { ...r.placement, x: round(at.x), y: round(at.y) } }))
}

/** A Wall of a Room drawn as a physical wall: a band from the Wall to the neighbour's Wall (Shared) or to the outer face (External). */
export interface PlanWall {
  room: string
  wall: number
  kind: 'shared' | 'external'
  thickness: number
  band: Point[]
}

// A Shared Wall is listed once from each side; floorDxf drops the second copy.
export function floorWalls(floor: Floor): PlanWall[] {
  return floor.rooms.flatMap(room => {
    const fs = faces(room)
    const others = neighbourFaces(floor, room)
    const thick = (i: number) => room.wallThickness?.[i] ?? EXTERNAL_WALL
    // Each Wall split into stretches along t: Shared with the nearest neighbour facing it there, or External (m null).
    const stretches = fs.map(f => {
      const matches = others.map(({ g }) => sharing(f, g)).filter(m => m !== null).sort((p, q) => p.gap - q.gap)
      const t = { x: -f.n.y, y: f.n.x }
      const [f0, f1] = [dot(f.a, t), dot(f.b, t)].sort((p, q) => p - q)
      const cuts = [...new Set([f0, f1, ...matches.flatMap(m => [m.from, m.to])])].sort((p, q) => p - q)
      const out: { from: number; to: number; m: (typeof matches)[number] | null }[] = []
      cuts.slice(1).forEach((to, k) => {
        const from = cuts[k], mid = (from + to) / 2
        const m = matches.find(m => m.from <= mid && mid <= m.to) ?? null
        const last = out[out.length - 1]
        if (last && last.m === m) last.to = to
        else out.push({ from, to, m })
      })
      return { t, out }
    })
    // Is Wall i External at its starting (end = false) or finishing Corner? Its outer face is offset only where it is.
    const externalAt = (i: number, end: boolean) => {
      const f = fs[i], { t, out } = stretches[i]
      const s = dot(end ? f.b : f.a, t)
      return !out.find(p => p.from <= s && s <= p.to)?.m
    }
    // Outer face Corners: where each Wall's offset line meets the previous Wall's, so External Walls mitre.
    const outer = fs.map((f, i) => {
      const j = (i + fs.length - 1) % fs.length, e = fs[j]
      const p = plus(e.a, e.n, externalAt(j, true) ? thick(j) : 0), q = plus(f.a, f.n, externalAt(i, false) ? thick(i) : 0)
      const d = plus(e.b, e.a, -1), t = plus(f.b, f.a, -1)
      const cross = d.x * t.y - d.y * t.x
      if (Math.abs(cross) < 1e-9) return q
      return plus(p, d, ((q.x - p.x) * t.y - (q.y - p.y) * t.x) / cross)
    })
    return fs.flatMap((f, i) => {
      const { t, out } = stretches[i]
      const at = (s: number) => plus(f.a, t, s - dot(f.a, t))
      // Walk each stretch in the Wall's own direction.
      const forward = dot(f.b, t) > dot(f.a, t)
      return (forward ? out : [...out].reverse()).map(({ from, to, m }): PlanWall => {
        const [s0, s1] = forward ? [from, to] : [to, from]
        if (m) {
          const band = [at(s0), at(s1), plus(at(s1), f.n, m.gap), plus(at(s0), f.n, m.gap)]
          return { room: room.id, wall: i, kind: 'shared', thickness: round(m.gap), band: band.map(roundPoint) }
        }
        const atEnd = (s: number, corner: Point) => (Math.abs(s - dot(corner, t)) < 1e-6)
        const band = [
          at(s0), at(s1),
          atEnd(s1, f.b) ? outer[(i + 1) % fs.length] : plus(at(s1), f.n, thick(i)),
          atEnd(s0, f.a) ? outer[i] : plus(at(s0), f.n, thick(i)),
        ]
        return { room: room.id, wall: i, kind: 'external', thickness: thick(i), band: band.map(roundPoint) }
      })
    })
  })
}

/** Override one Wall's thickness. A Shared Wall is the gap between two Rooms, so this Room moves to make it that thick. */
// ponytail: one override per Wall, so on a partly Shared Wall it also thickens the External stretch. Key overrides by stretch if that bites.
export function setWallThickness(house: House, roomId: string, wall: number, thickness: number, kind?: PlanWall['kind']): House {
  const floor = floorOf(house, roomId)
  const current = floorWalls(floor).find(w => w.room === roomId && w.wall === wall && (!kind || w.kind === kind))
  house = changeRoom(house, roomId, r => ({ ...r, wallThickness: { ...r.wallThickness, [wall]: thickness } }))
  if (current?.kind !== 'shared') return house
  const room = floor.rooms.find(r => r.id === roomId)!
  const at = plus(room.placement, faces(room)[wall].n, current.thickness - thickness)
  return changeRoom(house, roomId, r => ({ ...r, placement: { ...r.placement, x: round(at.x), y: round(at.y) } }))
}

/** Replace Wall `i` of a Room in place. One edit cannot move Wall indices, so its Openings and thickness override stay where they were. */
export function setWall(house: House, roomId: string, i: number, wall: Wall): House {
  return changeRoom(house, roomId, r => ({ ...r, walls: r.walls.map((w, j) => (j === i ? wall : w)) }))
}

/**
 * Insert a Wall before Wall `at` (or at the end). Openings and thickness overrides are keyed by Wall index,
 * so those on later Walls move up one, staying on the Walls they were on.
 */
export function insertWall(house: House, roomId: string, at: number, wall: Wall): House {
  return renumberWalls(house, roomId, i => (i < at ? i : i + 1), r => ({ ...r, walls: [...r.walls.slice(0, at), wall, ...r.walls.slice(at)] }))
}

/** Delete Wall `i` with its Openings and thickness override; later Walls' ones move down. Too few Walls left to close reopens the Room. */
export function deleteWall(house: House, roomId: string, i: number): House {
  return renumberWalls(house, roomId, j => (j < i ? j : j === i ? null : j - 1), r => {
    const walls = r.walls.filter((_, j) => j !== i)
    const stillCloses = (r.closure === 'calculated' && walls.length >= 2) || (r.closure === 'measured' && walls.length >= 3)
    return { ...r, walls, closure: stillCloses ? r.closure : 'open' }
  })
}

/** Change a Room's Walls, moving its Openings and thickness overrides to their Walls' new indices (null deletes them). */
function renumberWalls(house: House, roomId: string, to: (i: number) => number | null, change: (room: Room) => Room): House {
  const floor = floorOf(house, roomId)
  const wallThickness = (room: Room) => Object.fromEntries(Object.entries(room.wallThickness ?? {})
    .flatMap(([i, t]) => { const j = to(Number(i)); return j === null ? [] : [[j, t]] }))
  house = changeRoom(house, roomId, r => ({ ...change(r), ...(r.wallThickness && { wallThickness: wallThickness(r) }) }))
  return changeFloor(house, floor.id, f => (f.openings ? { ...f, openings: f.openings.flatMap(o => {
    if (o.room !== roomId) return [o]
    const wall = to(o.wall)
    return wall === null ? [] : [{ ...o, wall }]
  }) } : f))
}
