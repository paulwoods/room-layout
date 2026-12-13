// Save-file: one House per file, for import, export and hand backups (ADR-0002). The server checks every saved House with checkHouse.
import type { Floor, House, Opening, Placement, Room, StubWall } from './house'
import { wallCount, type Wall } from './room'

const FORMAT = 'room-layout'
const VERSION = 1

export const toSaveFile = (house: House) => JSON.stringify({ format: FORMAT, version: VERSION, house }, null, 2)

/** Read a save-file back into a House, or throw a clear message: never a half-read House. */
export function parseSaveFile(text: string): House {
  let file: any
  try {
    file = JSON.parse(text)
  } catch {
    throw unreadable('it is not valid JSON')
  }
  if (file?.format !== FORMAT) throw unreadable('it was not exported from Room Layout')
  if (file.version !== VERSION) throw unreadable(`it is version ${file.version}, and this app reads version ${VERSION}`)
  return checkHouse(file.house, unreadable)
}

/** The House itself, whole and consistent, or throw. Per-Wall thickness overrides, from before every wall was 4.5″, are dropped. */
export function checkHouse(house: unknown, fail = (why: string) => new Error(why)): House {
  if (!isHouse(house)) throw fail('its House is incomplete or damaged')
  if (!isIntact(house)) throw fail('an Opening points at a Room or Wall that is not there')
  return { ...house, floors: house.floors.map(f => ({ ...f, rooms: f.rooms.map(({ wallThickness: _, ...r }: Room & { wallThickness?: unknown }) => r) })) }
}

const unreadable = (why: string) => new Error(`This file is not a readable Room Layout save-file: ${why}.`)

const isText = (v: unknown): v is string => typeof v === 'string'
const isLength = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0
const isNamed = (v: any) => isText(v?.id) && isText(v?.name)

const isWall = (w: any): w is Wall =>
  isLength(w?.length) && (w.turn === 'left' || w.turn === 'right') && (w.angle === undefined || isLength(w.angle))
const isPlacement = (p: any): p is Placement =>
  Number.isFinite(p?.x) && Number.isFinite(p.y) && [0, 90, 180, 270].includes(p.rotation)
  && (p.locked === undefined || typeof p.locked === 'boolean')
const isStubWall = (s: any): s is StubWall => isText(s?.id) && Number.isInteger(s.wall) && s.wall >= 0 && isLength(s.offset) && isLength(s.length)
const isRoom = (r: any): r is Room =>
  isNamed(r) && ['open', 'calculated', 'measured'].includes(r.closure) && Array.isArray(r.walls) && r.walls.every(isWall)
  && isPlacement(r.placement) && (r.ceilingHeight === undefined || isLength(r.ceilingHeight))
  && (r.stubWalls === undefined || (Array.isArray(r.stubWalls) && r.stubWalls.every(isStubWall)))
const isOpening = (o: any): o is Opening =>
  isText(o?.id) && ['door', 'window', 'archway', 'fireplace'].includes(o.kind) && isText(o.room) && Number.isInteger(o.wall) && o.wall >= 0
  && isLength(o.offset) && isLength(o.width)
const isFloor = (f: any): f is Floor => isNamed(f) && Array.isArray(f.rooms) && f.rooms.every(isRoom)
  && (f.openings === undefined || (Array.isArray(f.openings) && f.openings.every(isOpening)))
const isHouse = (h: any): h is House => isNamed(h) && Array.isArray(h.floors) && h.floors.length > 0 && h.floors.every(isFloor)

/** Every Opening and Stub Wall points at a Wall that still exists on its Room — the range every draw path already assumes. */
const isIntact = (h: House): boolean =>
  h.floors.every(f => (f.openings ?? []).every(o => {
    const room = f.rooms.find(r => r.id === o.room)
    return !!room && o.wall < wallCount(room.walls, room.closure)
  }) && f.rooms.every(r => (r.stubWalls ?? []).every(s => s.wall < wallCount(r.walls, r.closure))))
