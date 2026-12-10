// The Floor Plan core: pure domain logic, no React or browser APIs.
import { outline, round, type Closure, type Outline, type Point, type Wall } from './room'

export interface Room {
  id: string
  name: string
  walls: Wall[]
  closure: Closure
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

export function updateRoom(house: House, roomId: string, changes: Pick<Room, 'walls' | 'closure'>): House {
  return changeRoom(house, roomId, r => ({ ...r, ...changes }))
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
