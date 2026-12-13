import { expect, test } from 'vitest'
import { addFloor, addRoom, createHouse, rotateRoom } from './house'
import { moveRoom, putStubWall } from './walls'
import { putOpening } from './openings'
import { setRoom } from './testing'
import { parseSaveFile, toSaveFile } from './saveFile'

test('a save-file round-trips to an identical House', () => {
  let house = addFloor(createHouse('12 Elm St'), 'First')
  house = addRoom(house, house.floors[0].id, 'Kitchen')
  const walls = [{ length: 148.3, turn: 'left' as const }, { length: 60, turn: 'right' as const, angle: 135 }]
  const kitchen = house.floors[0].rooms[0].id
  house = setRoom(house, kitchen, { walls, closure: 'calculated', ceilingHeight: 96.5 })
  house = rotateRoom(moveRoom(house, kitchen, 30.2, -12), kitchen)
  house = putOpening(house, { id: 'd', kind: 'door', room: kitchen, wall: 0, offset: 12.5, width: 32 })
  house = putOpening(house, { id: 'a', kind: 'archway', room: kitchen, wall: 1, offset: 5, width: 36 })
  house = putOpening(house, { id: 'f', kind: 'fireplace', room: kitchen, wall: 2, offset: 20, width: 48 })
  house = putStubWall(house, kitchen, { id: 's', wall: 1, offset: 0, length: 24 })
  expect(parseSaveFile(toSaveFile(house))).toEqual(house)
})

test.each([
  ['not JSON', 'hello'],
  ['some other JSON', '{"name": "12 Elm St"}'],
  ['a House with no Floors', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": []}}'],
  ['a Wall with a text length', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "open", "placement": {"x": 0, "y": 0, "rotation": 0}, "walls": [{"length": "120", "turn": "left"}]}]}]}}'],
  ['a Room with an unknown Closure', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "done", "placement": {"x": 0, "y": 0, "rotation": 0}, "walls": []}]}]}}'],
  ['a Room with no placement', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "open", "walls": []}]}]}}'],
  ['a text lock', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "open", "placement": {"x": 0, "y": 0, "rotation": 0, "locked": "yes"}, "walls": []}]}]}}'],
  ['a Stub Wall with a text length', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "open", "placement": {"x": 0, "y": 0, "rotation": 0}, "walls": [{"length": 120, "turn": "left"}], "stubWalls": [{"id": "s", "wall": 0, "offset": 0, "length": "24"}]}]}]}}'],
  ['a Stub Wall on a Wall that is not there', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "open", "placement": {"x": 0, "y": 0, "rotation": 0}, "walls": [{"length": 120, "turn": "left"}], "stubWalls": [{"id": "s", "wall": 3, "offset": 0, "length": 24}]}]}]}}'],
  ['a Room rotated 45°', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "open", "placement": {"x": 0, "y": 0, "rotation": 45}, "walls": []}]}]}}'],
  ['a text ceiling height', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "open", "ceilingHeight": "96", "placement": {"x": 0, "y": 0, "rotation": 0}, "walls": []}]}]}}'],
  ['an Opening that is not a Door, Window, Archway or Fireplace', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [], "openings": [{"id": "o", "kind": "hatch", "room": "r", "wall": 0, "offset": 10, "width": 30}]}]}}'],
  ['an Opening with a text width', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [], "openings": [{"id": "o", "kind": "door", "room": "r", "wall": 0, "offset": 10, "width": "30"}]}]}}'],
  ['an Opening on a Wall that is not there', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "open", "placement": {"x": 0, "y": 0, "rotation": 0}, "walls": [{"length": 120, "turn": "left"}]}], "openings": [{"id": "o", "kind": "door", "room": "r", "wall": 9, "offset": 10, "width": 30}]}]}}'],
  ['an Opening in a Room that is not there', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [], "openings": [{"id": "o", "kind": "door", "room": "ghost", "wall": 0, "offset": 10, "width": 30}]}]}}'],
  ['a save-file from a newer version', '{"format": "room-layout", "version": 2, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": []}]}}'],
])('a malformed save-file (%s) is rejected with a clear message', (_, text) => {
  expect(() => parseSaveFile(text)).toThrow(/^This file is not a readable Room Layout save-file/)
})

test('a save-file from before Openings existed still loads', () => {
  const text = '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": []}]}}'
  expect(parseSaveFile(text).floors[0].openings).toBeUndefined()
})

test('an old save-file with per-Wall thickness overrides imports, without them', () => {
  const house = parseSaveFile('{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "open", "wallThickness": {"1": 8}, "placement": {"x": 0, "y": 0, "rotation": 0}, "walls": []}]}]}}')
  expect(house.floors[0].rooms[0]).not.toHaveProperty('wallThickness')
})
