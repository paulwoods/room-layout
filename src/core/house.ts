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
}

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

export function deleteRoom(house: House, roomId: string): House {
  return { ...house, floors: house.floors.map(f => ({ ...f, rooms: f.rooms.filter(r => r.id !== roomId) })) }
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
      let angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
      if (angle > 90) angle -= 180
      if (angle <= -90) angle += 180
      return { length: w.length, at: roundPoint({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), angle: round(angle) }
    }),
  }
}

function changeRoom(house: House, roomId: string, change: (room: Room) => Room): House {
  return { ...house, floors: house.floors.map(f => ({ ...f, rooms: f.rooms.map(r => (r.id === roomId ? change(r) : r)) })) }
}

/** Drag a Room so its first Corner sits at (x, y) on the Floor Plan. */
export function moveRoom(house: House, roomId: string, x: number, y: number): House {
  return changeRoom(house, roomId, r => ({ ...r, placement: { ...r.placement, x: round(x), y: round(y) } }))
}

/** The Room's outline in plan coordinates: rotated about its first Corner, then moved into place. */
export function planOutline(room: Room): Outline {
  const shape = outline(room.walls, room.closure)
  const { x, y, rotation } = room.placement
  return { ...shape, corners: shape.corners.map(c => {
    const r = quarterTurn(c, rotation)
    return { x: round(r.x + x), y: round(r.y + y) }
  }) }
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
