// The Floor Plan core: pure domain logic, no React or browser APIs.
import { outline, round, roundPoint, type Closure, type Outline, type Point, type Wall } from './room'

export interface Room {
  id: string
  name: string
  walls: Wall[]
  closure: Closure
  /** Measured floor-to-ceiling height in inches; unset until entered. */
  ceilingHeight?: number
  placement: Placement
  /** Thickness overrides in inches, by Wall index in the closed outline; unset Walls take the default. */
  wallThickness?: Record<number, number>
}

/** Where a Room sits on its Floor Plan: its first Corner's plan position, and its rotation anticlockwise in 90° steps. */
export interface Placement {
  x: number
  y: number
  rotation: 0 | 90 | 180 | 270
}

export interface Floor {
  id: string
  name: string
  rooms: Room[]
  /** Unset on Floors saved before Openings existed. */
  openings?: Opening[]
}

/**
 * A Door or Window, recorded once on its Floor against the Wall of the Room it was entered from.
 * In a Shared Wall it is found from the other Room by geometry, so it is never stored twice.
 */
export interface Opening {
  id: string
  kind: 'door' | 'window'
  room: string
  wall: number
  /** Inches from the Wall's starting Corner to the near edge of the Opening. */
  offset: number
  width: number
}

/** An Opening as seen from one Room, flagged when it runs past the end of its Wall. */
export type RoomOpening = Opening & { overflows: boolean }

export interface House {
  id: string
  name: string
  floors: Floor[]
}

export function createHouse(name: string): House {
  return {
    id: crypto.randomUUID(),
    name,
    floors: [{ id: crypto.randomUUID(), name: 'Ground', rooms: [] }],
  }
}

export function addRoom(house: House, floorId: string, name: string): House {
  const room: Room = { id: crypto.randomUUID(), name, walls: [], closure: 'open', placement: { x: 0, y: 0, rotation: 0 } }
  return {
    ...house,
    floors: house.floors.map(f => (f.id === floorId ? { ...f, rooms: [...f.rooms, room] } : f)),
  }
}

export function updateRoom(house: House, roomId: string, changes: Partial<Pick<Room, 'walls' | 'closure' | 'ceilingHeight'>>): House {
  return changeRoom(house, roomId, r => ({ ...r, ...changes }))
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

export function deleteRoom(house: House, roomId: string): House {
  return { ...house, floors: house.floors.map(f => ({
    ...f,
    rooms: f.rooms.filter(r => r.id !== roomId),
    ...(f.openings && { openings: f.openings.filter(o => o.room !== roomId) }),
  })) }
}

export function addFloor(house: House, name: string): House {
  return { ...house, floors: [...house.floors, { id: crypto.randomUUID(), name, rooms: [] }] }
}

export function renameFloor(house: House, floorId: string, name: string): House {
  return { ...house, floors: house.floors.map(f => (f.id === floorId ? { ...f, name } : f)) }
}

/** Move a Floor one place earlier (-1) or later (+1) in the House's order. */
export function moveFloor(house: House, floorId: string, by: -1 | 1): House {
  const from = house.floors.findIndex(f => f.id === floorId)
  const to = from + by
  if (from < 0 || to < 0 || to >= house.floors.length) return house
  const floors = [...house.floors]
  ;[floors[from], floors[to]] = [floors[to], floors[from]]
  return { ...house, floors }
}

/** Remove a Floor and its Rooms. A House always keeps at least one Floor. */
export function deleteFloor(house: House, floorId: string): House {
  if (house.floors.length <= 1) return house
  return { ...house, floors: house.floors.filter(f => f.id !== floorId) }
}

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

function changeRoom(house: House, roomId: string, change: (room: Room) => Room): House {
  return { ...house, floors: house.floors.map(f => ({ ...f, rooms: f.rooms.map(r => (r.id === roomId ? change(r) : r)) })) }
}

const floorOf = (house: House, roomId: string) => house.floors.find(f => f.rooms.some(r => r.id === roomId))!

/** Drop a Room with its first Corner at (x, y), snapped to a nearby neighbour's Wall if there is one. */
export function moveRoom(house: House, roomId: string, x: number, y: number): House {
  const floor = floorOf(house, roomId)
  const room = floor.rooms.find(r => r.id === roomId)!
  const at = snap(floor, { ...room, placement: { ...room.placement, x, y } })
  return changeRoom(house, roomId, r => ({ ...r, placement: { ...r.placement, x: round(at.x), y: round(at.y) } }))
}

/** The Room's outline in plan coordinates: rotated about its first Corner, then moved into place. */
export function planOutline(room: Room): Outline {
  const shape = outline(room.walls, room.closure)
  return { ...shape, corners: shape.corners.map(c => toPlan(room, c)) }
}

/** A point in a Room's own coordinates, moved onto the Floor Plan by the Room's placement. */
export function toPlan(room: Room, p: Point): Point {
  const r = quarterTurn(p, room.placement.rotation)
  return { x: round(r.x + room.placement.x), y: round(r.y + room.placement.y) }
}

/** A reference Floor's Room outlines, drawn faintly under another Floor: every Floor shares one origin, so they need no offset. */
export function referenceOutlines(house: House, floorId: string): Outline[] {
  return house.floors.find(f => f.id === floorId)?.rooms.map(planOutline) ?? []
}

/** Rotate a point anticlockwise about the origin by a multiple of 90°, exactly, without trig. */
function quarterTurn(p: Point, rotation: Placement['rotation']): Point {
  if (rotation === 90) return { x: -p.y, y: p.x }
  if (rotation === 180) return { x: -p.x, y: -p.y }
  if (rotation === 270) return { x: p.y, y: -p.x }
  return p
}

/** Turn a Room a further 90° anticlockwise about its first Corner. */
export function rotateRoom(house: House, roomId: string): House {
  return changeRoom(house, roomId, r => ({ ...r, placement: { ...r.placement, rotation: ((r.placement.rotation + 90) % 360) as Placement['rotation'] } }))
}

export const SHARED_WALL = 4.5
export const EXTERNAL_WALL = 6.5
/** A dropped Room's Wall closer than this many inches to a facing neighbour's Wall snaps to it. Tune on real Floor Plans. */
export const NEIGHBOUR_DISTANCE = 18
/** Facing Walls are a Shared Wall only up to this many inches apart, the thickest plausible interior wall; further apart, each is an External Wall. */
export const SHARED_WALL_MAX = 12

/** One Wall of a closed Room in plan coordinates, with its outward unit normal. */
interface Face { wall: number; a: Point; b: Point; n: Point }

const dot = (p: Point, q: Point) => p.x * q.x + p.y * q.y
const plus = (p: Point, q: Point, k = 1): Point => ({ x: p.x + q.x * k, y: p.y + q.y * k })

function faces(room: Room): Face[] {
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
function sharing(f: Face, g: Face) {
  const m = facing(f, g)
  return m && m.gap > 0 && m.gap <= SHARED_WALL_MAX ? m : null
}

const neighbourFaces = (floor: Floor, room: Room) =>
  floor.rooms.filter(r => r.id !== room.id).flatMap(other => faces(other).map(g => ({ other, g })))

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

const changeFloor = (house: House, floorId: string, change: (floor: Floor) => Floor): House =>
  ({ ...house, floors: house.floors.map(f => (f.id === floorId ? change(f) : f)) })

/** Add an Opening, or replace the one with the same id. Its Room and Wall become its anchor, so an edit from either side of a Shared Wall keeps one Opening. */
export function putOpening(house: House, opening: Opening): House {
  return changeFloor(house, floorOf(house, opening.room).id, f => {
    const others = (f.openings ?? []).filter(o => o.id !== opening.id)
    return { ...f, openings: [...others, opening] }
  })
}

/** The point the given distance along a Wall from its starting Corner. */
const along = (f: Face, s: number) => plus(f.a, plus(f.b, f.a, -1), s / Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y))

/**
 * The Openings in a Room's Walls, each measured from that Room's side, and whether it runs past the end
 * of the Wall it was entered on (so both sides of a Shared Wall agree).
 */
export function roomOpenings(floor: Floor, roomId: string): RoomOpening[] {
  const own = faces(floor.rooms.find(r => r.id === roomId)!)
  return (floor.openings ?? []).flatMap(o => {
    const anchor = floor.rooms.find(r => r.id === o.room)
    if (!anchor) return []
    const length = outline(anchor.walls, anchor.closure).walls[o.wall]?.length ?? 0
    const overflows = o.offset + o.width > length
    if (o.room === roomId) return [{ ...o, overflows }]
    // From the other side of a Shared Wall: find this Room's Wall facing the anchor Wall, and measure along it.
    const f = faces(anchor)[o.wall]
    const g = f && own.find(g => sharing(f, g))
    if (!g) return []
    const t = plus(g.b, g.a, -1), gLength = Math.hypot(t.x, t.y)
    const from = (p: Point) => dot(plus(p, g.a, -1), t) / gLength
    const offset = round(Math.min(from(along(f, o.offset)), from(along(f, o.offset + o.width))))
    return [{ ...o, room: roomId, wall: g.wall, offset, overflows }]
  })
}

export function deleteOpening(house: House, openingId: string): House {
  return { ...house, floors: house.floors.map(f => (f.openings ? { ...f, openings: f.openings.filter(o => o.id !== openingId) } : f)) }
}

/** An Opening drawn on the Floor Plan: a band across its physical wall, with its width labelled at the band's middle. */
export interface PlanOpening {
  id: string
  kind: Opening['kind']
  width: number
  band: Point[]
  at: Point
  /** Text angle in degrees anticlockwise, kept upright: -90 < angle <= 90. */
  angle: number
}

export function floorOpenings(floor: Floor): PlanOpening[] {
  const walls = floorWalls(floor)
  return (floor.openings ?? []).flatMap(o => {
    const anchor = floor.rooms.find(r => r.id === o.room)
    const f = anchor && faces(anchor)[o.wall]
    if (!f) return []
    const p = along(f, o.offset), q = along(f, o.offset + o.width)
    // On a partly Shared Wall, the stretch holding the Opening's middle sets how deep it cuts.
    const t = plus(f.b, f.a, -1), centre = dot(plus(p, q), t) / 2
    const stretches = walls.filter(w => w.room === o.room && w.wall === o.wall)
    const holds = ({ band: [a, b] }: PlanWall) => (dot(a, t) - centre) * (dot(b, t) - centre) <= 0
    const thickness = (stretches.find(holds) ?? stretches[0]).thickness
    const band = [p, q, plus(q, f.n, thickness), plus(p, f.n, thickness)]
    const angle = upright((Math.atan2(f.b.y - f.a.y, f.b.x - f.a.x) * 180) / Math.PI)
    const mid = plus(plus(p, q), f.n, thickness)
    return [{ id: o.id, kind: o.kind, width: o.width, band: band.map(roundPoint), at: roundPoint({ x: mid.x / 2, y: mid.y / 2 }), angle }]
  })
}
