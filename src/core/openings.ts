// Openings: Doors, Windows, Archways and Fireplaces, recorded once on their Floor against the Wall of the Room they were entered from,
// shown in every Room they touch, and drawn on the Floor Plan.
import { changeFloor, floorOf, fromPlan, isLocked, type Floor, type House, type Opening } from './house'
import { along, faces, floorWalls, hasWall, sharing, type PlanWall } from './walls'
import { upright } from './labels'
import { dot, outline, plus, round, roundPoint, type Point } from './room'

/** An Opening as seen from one Room, flagged when it runs past the end of its Wall. */
export type RoomOpening = Opening & { overflows: boolean }

/** Add an Opening, or replace the one with the same id. Its Room and Wall become its anchor, so an edit from either side of a Shared Wall keeps one Opening. A Room-shaped row may carry the derived `overflows` flag; it is ignored here. A Wall the Room does not have leaves the House unchanged. */
export function putOpening(house: House, { overflows: _overflows, ...opening }: Opening & { overflows?: boolean }): House {
  if (!hasWall(house, opening.room, opening.wall)) return house
  // Neither the Room it is entered from nor the Room it was anchored to may be locked: an edit re-anchors it.
  const was = floorOf(house, opening.room).openings?.find(o => o.id === opening.id)
  if (isLocked(house, opening.room) || (was && isLocked(house, was.room))) return house
  return changeFloor(house, floorOf(house, opening.room).id, f => {
    const others = (f.openings ?? []).filter(o => o.id !== opening.id)
    return { ...f, openings: [...others, opening] }
  })
}

export function deleteOpening(house: House, openingId: string): House {
  return { ...house, floors: house.floors.map(f => (f.openings ? { ...f, openings: f.openings.filter(o => o.id !== openingId || isLocked(house, o.room)) } : f)) }
}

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
    if (o.kind === 'fireplace') return [] // a recess, not through the Wall: the Room behind doesn't see it
    // From the other side of a Shared Wall: find this Room's Wall facing the anchor Wall, and measure along it.
    const f = faces(anchor)[o.wall]
    const g = f && own.find(g => sharing(f, g))
    if (!g) return []
    const t = plus(g.b, g.a, -1), gLength = Math.hypot(t.x, t.y)
    const from = (p: Point) => dot(plus(p, g.a, -1), t) / gLength
    const offset = round(Math.min(from(along(f, o.offset)), from(along(f, o.offset + o.width))))
    // On a partly Shared Wall, an Opening off the end of this Room's Wall is not in this Room.
    if (offset >= gLength || offset + o.width <= 0) return []
    return [{ ...o, room: roomId, wall: g.wall, offset, overflows }]
  })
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

/** A Room's wall bands, and the bands of the Openings it shows, in the Room's own coordinates: the Room drawing's walls, as the Floor Plan draws them. */
export function roomBands(floor: Floor, roomId: string): { walls: PlanWall[]; openings: PlanOpening[] } {
  const room = floor.rooms.find(r => r.id === roomId)!
  const shown = new Set(roomOpenings(floor, roomId).map(o => o.id))
  const back = (band: Point[]) => band.map(p => fromPlan(room, p))
  return {
    walls: floorWalls(floor).filter(w => w.room === roomId).map(w => ({ ...w, band: back(w.band) })),
    openings: floorOpenings(floor).filter(o => shown.has(o.id)).map(o => ({ ...o, band: back(o.band) })),
  }
}
