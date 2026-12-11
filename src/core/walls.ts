// Walls: a Room's Wall list with its index-keyed data, and the physical walls a Floor Plan draws.
import { changeFloor, changeRoom, floorOf, planOutline, type Floor, type Placement, type Room, type House, type StubWall } from './house'
import { closings, dot, outline, plus, round, roundPoint, type Closure, type Point, type Wall, wallCount } from './room'
import { upright } from './labels'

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

/** Whether the Room has Wall `i`, counting a calculated last Wall: the range every Wall-numbered write must stay in. */
export function hasWall(house: House, roomId: string, i: number) {
  const room = floorOf(house, roomId).rooms.find(r => r.id === roomId)!
  return Number.isInteger(i) && i >= 0 && i < wallCount(room.walls, room.closure)
}

/** Override one Wall's thickness; a Wall the Room does not have leaves the House unchanged. A Shared Wall is the gap between two Rooms, so any Wall with a Shared stretch — even partly External — moves this Room to make it that thick. */
export function setWallThickness(house: House, roomId: string, wall: number, thickness: number): House {
  if (!hasWall(house, roomId, wall)) return house
  const floor = floorOf(house, roomId)
  const current = floorWalls(floor).find(w => w.room === roomId && w.wall === wall && w.kind === 'shared')
  house = changeRoom(house, roomId, r => ({ ...r, wallThickness: { ...r.wallThickness, [wall]: thickness } }))
  if (!current) return house
  const room = floor.rooms.find(r => r.id === roomId)!
  const at = plus(room.placement, faces(room)[wall].n, current.thickness - thickness)
  return changeRoom(house, roomId, r => ({ ...r, placement: { ...r.placement, x: round(at.x), y: round(at.y) } }))
}

/** Set every External Wall of a Room to one thickness, once. A Wall with any Shared stretch is left alone: changing it would move the Room. */
export function setExternalThickness(house: House, roomId: string, thickness: number): House {
  const external = wallThicknesses(floorOf(house, roomId), roomId).filter(row => row.kinds.every(k => k === 'external'))
  return changeRoom(house, roomId, r => ({ ...r, wallThickness: { ...r.wallThickness, ...Object.fromEntries(external.map(row => [row.wall, thickness])) } }))
}

/** One row of a Floor Plan's thickness panel: one per Wall, however its stretches are drawn. */
export interface WallRow {
  wall: number
  kinds: PlanWall['kind'][]
  thickness: number
}

/** A Room's Walls as the thickness panel shows them: one per Wall, with the kinds its stretches are drawn as, and its thickness — the override, or a Shared stretch's measured gap, or the External default. */
export function wallThicknesses(floor: Floor, roomId: string): WallRow[] {
  const rows = new Map<number, { kinds: Set<PlanWall['kind']>; shared?: number }>()
  for (const w of floorWalls(floor)) {
    if (w.room !== roomId) continue
    const row = rows.get(w.wall) ?? rows.set(w.wall, { kinds: new Set() }).get(w.wall)!
    row.kinds.add(w.kind)
    if (w.kind === 'shared') row.shared = w.thickness
  }
  const room = floor.rooms.find(r => r.id === roomId)!
  return [...rows]
    .map(([wall, { kinds, shared }]): WallRow => ({ wall, kinds: [...kinds], thickness: room.wallThickness?.[wall] ?? shared ?? EXTERNAL_WALL }))
    .sort((a, b) => a.wall - b.wall)
}

/** Replace Wall `i` of a Room in place. One edit cannot move Wall indices, so its Openings and thickness override stay where they were. */
export function setWall(house: House, roomId: string, i: number, wall: Wall): House {
  return reshapeRoom(house, roomId, j => j, r => ({ ...r, walls: r.walls.map((w, j) => (j === i ? wall : w)) }))
}

/**
 * Insert a Wall before Wall `at` (or at the end). Openings and thickness overrides are keyed by Wall index,
 * so those on later Walls move up one, staying on the Walls they were on.
 */
export function insertWall(house: House, roomId: string, at: number, wall: Wall): House {
  return reshapeRoom(house, roomId, i => (i < at ? i : i + 1), r => ({ ...r, walls: [...r.walls.slice(0, at), wall, ...r.walls.slice(at)] }))
}

/** Delete Wall `i` with its Openings and thickness override; later Walls' ones move down. */
export function deleteWall(house: House, roomId: string, i: number): House {
  return reshapeRoom(house, roomId, j => (j < i ? j : j === i ? null : j - 1), r => ({ ...r, walls: r.walls.filter((_, j) => j !== i) }))
}

/** Open or close a Room. A Closure its Walls cannot support (see closings) leaves the House unchanged; reopening drops what was on a calculated last Wall. */
export function setClosure(house: House, roomId: string, closure: Closure): House {
  const room = floorOf(house, roomId).rooms.find(r => r.id === roomId)!
  if (closure !== 'open' && !closings(room.walls).includes(closure)) return house
  return reshapeRoom(house, roomId, i => i, r => ({ ...r, closure }))
}

/** Drop every Opening and thickness override that names a Wall its Room no longer has, as Houses saved before the Wall operations kept them in range may. */
export const dropStranded = (house: House): House =>
  house.floors.flatMap(f => f.rooms).reduce((h, r) => reshapeRoom(h, r.id, i => i, room => room), house)

/**
 * The one way a Room's Walls or Closure change. Openings, Stub Walls and thickness overrides are keyed by Wall index, so each moves
 * to its Wall's new index (null deletes it). When the Walls can no longer support the Closure, the Room reopens, the
 * same rule the Close buttons use; then anything past the last Wall, such as on a calculated Wall now gone, is dropped.
 */
function reshapeRoom(house: House, roomId: string, to: (i: number) => number | null, change: (room: Room) => Room): House {
  const floor = floorOf(house, roomId)
  const before = floor.rooms.find(r => r.id === roomId)!
  if (before.placement.locked) return house
  const changed = change(before)
  const closes = changed.closure === 'open' || closings(changed.walls).includes(changed.closure)
  const after = { ...changed, closure: closes ? changed.closure : 'open' as const }
  const count = wallCount(after.walls, after.closure)
  const index = (i: number) => { const j = to(i); return j === null || j >= count ? null : j }
  const wallThickness = Object.fromEntries(Object.entries(before.wallThickness ?? {})
    .flatMap(([i, t]) => { const j = index(Number(i)); return j === null ? [] : [[j, t]] }))
  const stubWalls = before.stubWalls?.flatMap(s => { const wall = index(s.wall); return wall === null ? [] : [{ ...s, wall }] })
  house = changeRoom(house, roomId, () => ({ ...after, ...(before.wallThickness && { wallThickness }), ...(stubWalls && { stubWalls }) }))
  return changeFloor(house, floor.id, f => (f.openings ? { ...f, openings: f.openings.flatMap(o => {
    if (o.room !== roomId) return [o]
    const wall = index(o.wall)
    return wall === null ? [] : [{ ...o, wall }]
  }) } : f))
}

/** Add a Stub Wall, or replace the one with the same id. A Wall the Room does not have leaves the House unchanged. */
export function putStubWall(house: House, roomId: string, stub: StubWall): House {
  if (!hasWall(house, roomId, stub.wall)) return house
  return changeRoom(house, roomId, r => ({ ...r, stubWalls: [...(r.stubWalls ?? []).filter(s => s.id !== stub.id), stub] }))
}

export function deleteStubWall(house: House, roomId: string, stubId: string): House {
  return changeRoom(house, roomId, r => ({ ...r, stubWalls: (r.stubWalls ?? []).filter(s => s.id !== stubId) }))
}

/** A Stub Wall drawn: its band, and its length label at its middle, in the Room's own coordinates; flagged when it runs past the end of its Wall. */
export interface StubBand { id: string; length: number; band: Point[]; at: Point; angle: number; overflows: boolean }

export function stubWallBands(room: Room): StubBand[] {
  const shape = outline(room.walls, room.closure), c = shape.corners
  // Inside is left of each Wall walked anticlockwise, right walked clockwise; an open Room is walked with the wall on the right.
  const twiceArea = c.reduce((s, a, i) => { const b = c[(i + 1) % c.length]; return s + a.x * b.y - b.x * a.y }, 0)
  const side = shape.closed && twiceArea < 0 ? -1 : 1
  return (room.stubWalls ?? []).flatMap(s => {
    const a = c[s.wall], b = c[(s.wall + 1) % c.length], length = shape.walls[s.wall]?.length
    if (!a || !b || length === undefined) return []
    const t = { x: (b.x - a.x) / (length || 1), y: (b.y - a.y) / (length || 1) }, n = { x: -side * t.y, y: side * t.x }
    const p = plus(a, t, s.offset), q = plus(a, t, s.offset + SHARED_WALL)
    return [{
      id: s.id, length: s.length,
      band: [p, q, plus(q, n, s.length), plus(p, n, s.length)].map(roundPoint),
      at: roundPoint(plus(plus(p, t, SHARED_WALL / 2), n, s.length / 2)),
      angle: upright((Math.atan2(n.y, n.x) * 180) / Math.PI),
      overflows: s.offset + SHARED_WALL > length,
    }]
  })
}
