// The Floor Plan core: pure domain logic, no React or browser APIs.
import type { Wall } from './room'

export interface Room {
  id: string
  name: string
  walls: Wall[]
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
  const room: Room = { id: crypto.randomUUID(), name, walls: [] }
  return {
    ...house,
    floors: house.floors.map(f => (f.id === floorId ? { ...f, rooms: [...f.rooms, room] } : f)),
  }
}

export function setWalls(house: House, roomId: string, walls: Wall[]): House {
  return {
    ...house,
    floors: house.floors.map(f => ({ ...f, rooms: f.rooms.map(r => (r.id === roomId ? { ...r, walls } : r)) })),
  }
}
