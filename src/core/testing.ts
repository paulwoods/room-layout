// Test data: set a Room's stored state directly, where production edits go through the Wall operations.
import type { House, Room } from './house'

/** Give one Room of a test House stored data — walls, closure, ceiling height — bypassing the editing interface. */
export function setRoom(house: House, roomId: string, changes: Partial<Pick<Room, 'walls' | 'closure' | 'ceilingHeight'>>): House {
  return { ...house, floors: house.floors.map(f => ({ ...f, rooms: f.rooms.map(r => (r.id === roomId ? { ...r, ...changes } : r)) })) }
}
