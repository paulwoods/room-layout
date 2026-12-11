// Which screen is open, as a URL path: /house/<id>/floor/<id>/room/<id>, each level optional from the right.
// Pure: App does the browser history.
import type { Floor, House, Room } from './house'

export interface Route {
  house?: string
  floor?: string
  room?: string
}

/** Where a Route leads in these Houses: the deepest part of it that exists, and the level that was missing, if any. */
export interface Place {
  route: Route
  missing?: 'House' | 'Floor' | 'Room'
  house?: House
  floor?: Floor
  room?: Room
}

const PATH = /^\/(?:house\/([^/]+)(?:\/floor\/([^/]+)(?:\/room\/([^/]+))?)?)?$/

/** An unrecognised path is the Houses list. */
export function parseRoute(path: string): Route {
  const [, house, floor, room] = PATH.exec(path) ?? []
  return { house, floor, room }
}

export function routePath({ house, floor, room }: Route): string {
  if (!house) return '/'
  if (!floor) return `/house/${house}`
  return `/house/${house}/floor/${floor}` + (room ? `/room/${room}` : '')
}

export function parentRoute({ house, floor, room }: Route): Route {
  return room ? { house, floor } : floor ? { house } : {}
}

export function resolve(houses: House[], { house: houseId, floor: floorId, room: roomId }: Route): Place {
  if (!houseId) return { route: {} }
  const house = houses.find(h => h.id === houseId)
  if (!house) return { route: {}, missing: 'House' }
  if (!floorId) return { route: { house: houseId }, house }
  const floor = house.floors.find(f => f.id === floorId)
  if (!floor) return { route: { house: houseId }, missing: 'Floor', house }
  const atFloor = { route: { house: houseId, floor: floorId }, house, floor }
  if (!roomId) return atFloor
  const room = floor.rooms.find(r => r.id === roomId)
  if (!room) return { ...atFloor, missing: 'Room' }
  return { route: { ...atFloor.route, room: roomId }, house, floor, room }
}

/** Most specific first, so a narrow tab or bookmark still shows what it is. */
export function placeTitle({ house, floor, room }: Place): string {
  return [room?.name, floor?.name, house?.name].filter(Boolean).join(' · ') || 'Room Layout'
}
