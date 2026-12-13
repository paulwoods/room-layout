// Split: divide a closed, unlocked Room in two along a new wall standing square off one of its Walls.
import { changeFloor, floorOf, toPlan, type House, type Placement, type Room } from './house'
import { roomOpenings } from './openings'
import { dot, outline, plus, round, type Point, type Wall } from './room'
import { stubWallBands, WALL } from './walls'

const KINDS = { door: 'Door', window: 'Window', archway: 'Archway', fireplace: 'Fireplace' }
const EPS = 0.05

/** Where the new wall runs, in the Room's own coordinates: near face P0→P1, far face Q0→Q1, from Wall `wall` across to Wall `to`. */
export interface Cut { wall: number; offset: number; to: number; p0: Point; q0: Point; p1: Point; q1: Point }

/** The new wall a Split of Wall `wall` at `offset` inches from its starting Corner would add, or why it can't. */
export function cutAcross(room: Room, wall: number, offset: number): Cut | { error: string } {
  const shape = outline(room.walls, room.closure), c = shape.corners
  if (!shape.closed) return { error: 'Close the Room before splitting it.' }
  const a = c[wall], b = c[(wall + 1) % c.length], length = shape.walls[wall]?.length
  if (!a || !b || !length) return { error: `The Room has no Wall ${wall + 1}.` }
  if (offset < EPS || offset + WALL > length - EPS) return { error: `The new wall must stand within Wall ${wall + 1}, leaving room on both sides.` }
  // Inside is left of each Wall walked anticlockwise, right walked clockwise.
  const twiceArea = c.reduce((s, p, i) => { const q = c[(i + 1) % c.length]; return s + p.x * q.y - q.x * p.y }, 0)
  const side = twiceArea < 0 ? -1 : 1
  const t = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }, n = { x: -side * t.y, y: side * t.x }
  // The first Wall a ray from `from` heading into the Room meets, and where.
  const hit = (from: Point) => {
    let best: { j: number; u: number; at: Point } | null = null
    c.forEach((e0, j) => {
      if (j === wall) return
      const e = plus(c[(j + 1) % c.length], e0, -1), w = plus(e0, from, -1)
      const den = n.x * e.y - n.y * e.x
      if (Math.abs(den) < 1e-9) return
      const u = (w.x * e.y - w.y * e.x) / den, v = (w.x * n.y - w.y * n.x) / den
      if (u > EPS && v >= -1e-9 && v <= 1 + 1e-9 && (!best || u < best.u)) best = { j, u, at: plus(from, n, u) }
    })
    return best as { j: number; u: number; at: Point } | null
  }
  const p0 = plus(a, t, offset), q0 = plus(a, t, offset + WALL)
  const p = hit(p0), q = hit(q0)
  if (!p || !q) return { error: 'The new wall does not reach across the Room.' }
  // ponytail: a Corner poking into the new wall between its two faces is not caught; check every Corner against the band if that bites.
  if (p.j !== q.j) return { error: 'The new wall would run into a Corner: move it along the Wall.' }
  return { wall, offset, to: p.j, p0, q0, p1: p.at, q1: q.at }
}

/** A Corner of a part, and where its outgoing Wall came from: a stretch of the old Wall `edge` starting `from` inches along it, or the new wall. */
interface Entry { p: Point; edge: number | null; from: number }

/**
 * Split a Room: the original keeps the part nearer the chosen Wall's starting Corner, the far part becomes a new Room named `name`
 * beyond a 4.5″ Shared Wall. Each Opening and Stub Wall goes with the part it lies in; a Split through one is refused.
 */
export function splitRoom(house: House, roomId: string, wall: number, offset: number, name: string): { house: House; newRoomId: string } | { error: string } {
  const floor = floorOf(house, roomId)
  const room = floor.rooms.find(r => r.id === roomId)!
  if (room.placement.locked) return { error: 'Unlock the Room before splitting it.' }
  const cut = cutAcross(room, wall, offset)
  if ('error' in cut) return cut
  const c = outline(room.walls, room.closure).corners, count = c.length
  const at = (i: number) => c[((i % count) + count) % count]
  const k = cut.wall, j = cut.to
  const dist = (p: Point, q: Point) => Math.hypot(q.x - p.x, q.y - p.y)

  // Walking the Room, the far face's end comes before the near face's along Wall j.
  const near: Entry[] = [{ p: cut.p0, edge: null, from: 0 }, { p: cut.p1, edge: j, from: dist(at(j), cut.p1) }]
  for (let i = j + 1; (i - k) % count !== 0; i++) near.push({ p: at(i), edge: i % count, from: 0 })
  near.push({ p: at(k), edge: k, from: 0 })
  const far: Entry[] = [{ p: cut.q0, edge: k, from: offset + WALL }]
  for (let i = k + 1; (i - j) % count !== 0; i++) far.push({ p: at(i), edge: i % count, from: 0 })
  far.push({ p: at(j), edge: j, from: 0 }, { p: cut.q1, edge: null, from: 0 })

  const found = [near, far].map(ring => {
    // Drop a Corner whose outgoing Wall has no length, as where the new wall meets a Corner exactly.
    const rest = ring.filter((e, i) => dist(e.p, ring[(i + 1) % ring.length].p) > EPS)
    // A Room's first Wall heads east, turned in 90° steps: start at a Wall square with the plan, the original's first Corner if it is here.
    const heading = (i: number) => { const d = plus(rest[(i + 1) % rest.length].p, rest[i].p, -1); return (Math.atan2(d.y, d.x) * 180) / Math.PI }
    const square = (i: number) => { const h = ((heading(i) % 90) + 90) % 90; return h < EPS || h > 90 - EPS }
    const keep = rest.findIndex(e => e.edge === 0 && e.from === 0)
    const start = keep >= 0 ? keep : rest.findIndex((_, i) => square(i))
    return start < 0 ? null : { ring: [...rest.slice(start), ...rest.slice(0, start)], turn: Math.round(heading(start) / 90) * 90 }
  })
  if (!found[0] || !found[1]) return { error: 'A part has no Wall square with the Floor Plan to start from.' }
  const parts = found as NonNullable<typeof found[number]>[]

  // Where a stretch of old Wall `edge` from s0 to s1 inches along it lies now: [part, Wall, inches along it], or null if it is cut.
  const place = (edge: number, s0: number, s1: number) => {
    for (const [part, { ring }] of parts.entries()) {
      for (const [i, e] of ring.entries()) {
        const length = dist(e.p, ring[(i + 1) % ring.length].p)
        if (e.edge === edge && s0 >= e.from - EPS && s1 <= e.from + length + EPS) return { part, wall: i, offset: round(s0 - e.from) }
      }
    }
    return null
  }
  for (const o of roomOpenings(floor, roomId)) {
    if (!place(o.wall, o.offset, o.offset + o.width)) return { error: `The new wall would pass through the ${KINDS[o.kind]} on Wall ${o.wall + 1}.` }
  }
  const quad = [cut.p0, cut.q0, cut.q1, cut.p1]
  for (const s of room.stubWalls ?? []) {
    const band = stubWallBands(room).find(b => b.id === s.id)?.band
    if (!place(s.wall, s.offset, s.offset + WALL) || (band && overlaps(band, quad))) return { error: `The new wall would pass through the Stub Wall on Wall ${s.wall + 1}.` }
  }

  const newRoomId = crypto.randomUUID()
  const rooms: Room[] = parts.map(({ ring, turn }, part) => ({
    ...(part === 0 ? room : { id: newRoomId, name, ...(room.ceilingHeight !== undefined && { ceilingHeight: room.ceilingHeight }) }),
    walls: wallsOf(ring.map(e => e.p)),
    closure: 'measured',
    placement: { ...toPlan(room, ring[0].p), rotation: (((room.placement.rotation + turn) % 360) + 360) % 360 as Placement['rotation'] },
    stubWalls: (room.stubWalls ?? []).flatMap(s => {
      const to = place(s.wall, s.offset, s.offset + WALL)!
      return to.part === part ? [{ ...s, wall: to.wall, offset: to.offset }] : []
    }),
  }))
  return {
    newRoomId,
    house: changeFloor(house, floor.id, f => ({
      ...f,
      rooms: f.rooms.flatMap(r => (r.id === roomId ? rooms : [r])),
      ...(f.openings && { openings: f.openings.map(o => {
        if (o.room !== roomId) return o
        const to = place(o.wall, o.offset, o.offset + o.width)!
        return { ...o, room: rooms[to.part].id, wall: to.wall, offset: to.offset }
      }) }),
    })),
  }
}

/** The Walls walking a ring of Corners, each turning left or right at its end, with its angle when it isn't 90°. */
function wallsOf(ring: Point[]): Wall[] {
  return ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length], r = ring[(i + 2) % ring.length]
    const e = plus(q, p, -1), f = plus(r, q, -1)
    const change = (Math.atan2(e.x * f.y - e.y * f.x, dot(e, f)) * 180) / Math.PI
    const angle = round(180 - Math.abs(change))
    return { length: round(Math.hypot(e.x, e.y)), turn: change >= 0 ? 'left' : 'right', ...(Math.abs(angle - 90) > EPS && { angle }) }
  })
}

/** Whether two convex polygons overlap by more than a touch: no edge of either separates them. */
function overlaps(a: Point[], b: Point[]) {
  return ![a, b].some(poly => poly.some((p, i) => {
    const q = poly[(i + 1) % poly.length], axis = { x: q.y - p.y, y: p.x - q.x }
    const span = (ps: Point[]) => ps.map(x => dot(x, axis))
    const sa = span(a), sb = span(b), len = Math.hypot(axis.x, axis.y) || 1
    return Math.min(...sa) >= Math.max(...sb) - EPS * len || Math.min(...sb) >= Math.max(...sa) - EPS * len
  }))
}
