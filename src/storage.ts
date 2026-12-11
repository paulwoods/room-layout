// Browser-only persistence (ADR-0001): one IndexedDB store of whole Houses.
import type { House, Room } from './core/house'
import { dropStranded } from './core/walls'

const db = new Promise<IDBDatabase>((resolve, reject) => {
  const open = indexedDB.open('room-layout', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('houses', { keyPath: 'id' })
  open.onsuccess = () => resolve(open.result)
  open.onerror = () => reject(open.error)
})

async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await db).transaction('houses', mode)
  const request = op(tx.objectStore('houses'))
  // Resolve on commit, not on request success, so a write is durable before callers move on.
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(request.result)
    tx.onerror = tx.onabort = () => reject(tx.error ?? request.error)
  })
}

// ponytail: older saved shapes are upgraded on load. Floors before Rooms had no rooms list;
// Rooms before closure marked a calculated last Wall with a null length; Rooms before placement sat at the origin.
// Replace with a versioned migration if this list keeps growing.
// Houses saved before the Wall operations kept every Opening on a Wall that exists may hold stranded ones: dropped here, saved on the next edit.
export const loadHouses = async () =>
  (await run<House[]>('readonly', s => s.getAll())).map(h => dropStranded({
    ...h,
    floors: h.floors.map(f => ({ ...f, rooms: (f.rooms ?? []).map(upgradeRoom) })),
  }))

function upgradeRoom(room: Room): Room {
  room = { ...room, placement: room.placement ?? { x: 0, y: 0, rotation: 0 } }
  if (room.closure) return room
  const calculated = room.walls.at(-1)?.length === null
  return { ...room, walls: calculated ? room.walls.slice(0, -1) : room.walls, closure: calculated ? 'calculated' : 'open' }
}
export const saveHouse = (house: House) => run('readwrite', s => s.put(house))
export const deleteHouse = (id: string) => run('readwrite', s => s.delete(id))
