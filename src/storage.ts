// Browser-only persistence (ADR-0001): one IndexedDB store of whole Houses.
import type { House } from './core/house'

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

// ponytail: Houses saved before Rooms existed have Floors without a rooms list; fill it in on load.
// Replace with a versioned migration if the stored shape changes again.
export const loadHouses = async () =>
  (await run<House[]>('readonly', s => s.getAll())).map(h => ({
    ...h,
    floors: h.floors.map(f => ({ ...f, rooms: f.rooms ?? [] })),
  }))
export const saveHouse = (house: House) => run('readwrite', s => s.put(house))
export const deleteHouse = (id: string) => run('readwrite', s => s.delete(id))
