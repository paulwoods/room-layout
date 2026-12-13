// Houses live on the server, in Postgres (ADR-0002). Saves go one at a time, each naming the version
// it started from; a failed save is retried until it lands, and a stale one stops saving until a reload.
import type { House, Room } from './core/house'
import { dropStranded } from './core/walls'

/** null while every edit is saved. */
export type SaveTrouble = { message: string, reload: boolean } | null

let trouble: SaveTrouble = null
const listeners = new Set<() => void>()
export const saveTrouble = () => trouble
export function onSaveTrouble(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function setTrouble(next: SaveTrouble) {
  trouble = next
  listeners.forEach(l => l())
}

/** The server's version of each House this tab last loaded or saved; 0 for one not on the server yet. */
const versions = new Map<string, number>()
/** The latest unsaved state of each House: null to delete it. */
const pending = new Map<string, House | null>()

// ponytail: older saved shapes are upgraded on load. Floors before Rooms had no rooms list;
// Rooms before closure marked a calculated last Wall with a null length; Rooms before placement sat at the origin.
// Replace with a versioned migration if this list keeps growing.
// Houses saved before the Wall operations kept every Opening on a Wall that exists may hold stranded ones: dropped here, saved on the next edit.
export async function loadHouses(): Promise<House[]> {
  const response = await fetch('/api/houses')
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  const rows: { version: number, house: House }[] = await response.json()
  return rows.map(({ version, house: h }) => {
    versions.set(h.id, version)
    return dropStranded({
      ...h,
      floors: h.floors.map(f => ({ ...f, rooms: (f.rooms ?? []).map(upgradeRoom) })),
    })
  })
}

function upgradeRoom(room: Room): Room {
  room = { ...room, placement: room.placement ?? { x: 0, y: 0, rotation: 0 } }
  if (room.closure) return room
  const calculated = room.walls.at(-1)?.length === null
  return { ...room, walls: calculated ? room.walls.slice(0, -1) : room.walls, closure: calculated ? 'calculated' : 'open' }
}
export const saveHouse = (house: House) => { pending.set(house.id, house); flush() }
export const deleteHouse = (id: string) => { pending.set(id, null); flush() }

const RETRY = 3000 // ms
let flushing = false

async function flush() {
  if (flushing || trouble?.reload) return
  flushing = true
  while (pending.size) {
    const [id, house] = pending.entries().next().value!
    const version = versions.get(id) ?? 0
    let response: Response
    try {
      response = house
        ? await fetch(`/api/houses/${encodeURIComponent(id)}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version, house }),
        })
        : await fetch(`/api/houses/${encodeURIComponent(id)}?version=${version}`, { method: 'DELETE' })
    } catch {
      response = new Response(null, { status: 503 })
    }
    if (response.status === 409 || response.status === 400) {
      setTrouble({
        reload: true,
        message: response.status === 409
          ? 'Not saved: this House was changed on another device. Reload to see the latest.'
          : `Not saved: the server refused this House (${(await response.json().catch(() => ({}))).error ?? 'bad request'}). Reload to see what is saved.`,
      })
      break
    }
    if (!response.ok) {
      setTrouble({ reload: false, message: 'Not saved — retrying…' })
      await new Promise(r => setTimeout(r, RETRY))
      continue
    }
    if (house) versions.set(id, (await response.json()).version)
    else versions.delete(id)
    // A newer edit made while this one was in flight stays pending for the next pass.
    if (pending.get(id) === house) pending.delete(id)
    if (!pending.size) setTrouble(null)
  }
  flushing = false
}
