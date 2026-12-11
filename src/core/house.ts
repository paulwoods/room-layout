// The House core: value types, CRUD, plan-coordinate mapping, and the tree-editing primitives every core
// module reaches through. Each Wall is a list index: the Wall operations in walls.ts guard its Openings
// and thickness overrides under insertions and deletions. Pure domain logic, no React or browser APIs.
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
  /** Unset on Rooms saved before Stub Walls existed. */
  stubWalls?: StubWall[]
}

/** A short wall standing square off one of its Room's Walls, into the Room, its other end free; as thick as a Shared Wall. */
export interface StubWall {
  id: string
  wall: number
  /** Inches from the Wall's starting Corner to the Stub Wall's nearer face. */
  offset: number
  /** How far it stands out from the Wall, in inches. */
  length: number
}

/** Where a Room sits on its Floor Plan: its first Corner's plan position, and its rotation anticlockwise in 90° steps. */
export interface Placement {
  x: number
  y: number
  rotation: 0 | 90 | 180 | 270
  /** Locked: nothing about the Room (placement, name, Walls, Openings, Stub Walls) changes, and it cannot be deleted, until unlocked; unset means unlocked. */
  locked?: boolean
}

export interface Floor {
  id: string
  name: string
  rooms: Room[]
  /** Unset on Floors saved before Openings existed. */
  openings?: Opening[]
}

/**
 * A Door, Window, Archway or Fireplace, recorded once on its Floor against the Wall of the Room it was entered from.
 * In a Shared Wall it is found from the other Room by geometry, so it is never stored twice; a Fireplace is a recess on its own side only.
 */
export interface Opening {
  id: string
  kind: 'door' | 'window' | 'archway' | 'fireplace'
  room: string
  wall: number
  /** Inches from the Wall's starting Corner to the near edge of the Opening. */
  offset: number
  width: number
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

/** Change a Room's ceiling height. Its Walls and Closure change only through the Wall operations (walls.ts), which keep its Openings and thickness overrides on Walls that exist. */
export function updateRoom(house: House, roomId: string, changes: Partial<Pick<Room, 'name' | 'ceilingHeight'>>): House {
  return changeRoom(house, roomId, r => ({ ...r, ...changes }))
}

export function deleteRoom(house: House, roomId: string): House {
  if (isLocked(house, roomId)) return house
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

/** Whether the Room is locked: nothing about it may change until it is unlocked. */
export const isLocked = (house: House, roomId: string) => house.floors.some(f => f.rooms.some(r => r.id === roomId && r.placement.locked))

/** Apply a change to one Room of the House, leaving every other Room alone; a locked Room is left as it is. */
export function changeRoom(house: House, roomId: string, change: (room: Room) => Room): House {
  if (isLocked(house, roomId)) return house
  return { ...house, floors: house.floors.map(f => ({ ...f, rooms: f.rooms.map(r => (r.id === roomId ? change(r) : r)) })) }
}

/** Apply a change to one Floor of the House. */
export const changeFloor = (house: House, floorId: string, change: (floor: Floor) => Floor): House =>
  ({ ...house, floors: house.floors.map(f => (f.id === floorId ? change(f) : f)) })

/** The Floor holding the given Room. */
export const floorOf = (house: House, roomId: string) => house.floors.find(f => f.rooms.some(r => r.id === roomId))!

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

/** A point on the Floor Plan, back in the Room's own coordinates: toPlan undone. */
export function fromPlan(room: Room, p: Point): Point {
  const back = { 0: 0, 90: 270, 180: 180, 270: 90 } as const
  return roundPoint(quarterTurn({ x: p.x - room.placement.x, y: p.y - room.placement.y }, back[room.placement.rotation]))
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

/** Lock or unlock a Room. */
export function lockRoom(house: House, roomId: string, locked: boolean): House {
  return { ...house, floors: house.floors.map(f => ({ ...f, rooms: f.rooms.map(r => (r.id === roomId ? { ...r, placement: { ...r.placement, locked } } : r)) })) }
}

/** Turn a Room a further 90° anticlockwise about its first Corner. */
export function rotateRoom(house: House, roomId: string): House {
  return changeRoom(house, roomId, r => ({ ...r, placement: { ...r.placement, rotation: ((r.placement.rotation + 90) % 360) as Placement['rotation'] } }))
}
