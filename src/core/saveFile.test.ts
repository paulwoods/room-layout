import { expect, test } from 'vitest'
import { addFloor, addRoom, createHouse, updateRoom } from './house'
import { parseSaveFile, toSaveFile } from './saveFile'

test('a save-file round-trips to an identical House', () => {
  let house = addFloor(createHouse('12 Elm St'), 'First')
  house = addRoom(house, house.floors[0].id, 'Kitchen')
  const walls = [{ length: 148.3, turn: 'left' as const }, { length: 60, turn: 'right' as const, angle: 135 }]
  house = updateRoom(house, house.floors[0].rooms[0].id, { walls, closure: 'calculated' })
  expect(parseSaveFile(toSaveFile(house))).toEqual(house)
})

test.each([
  ['not JSON', 'hello'],
  ['some other JSON', '{"name": "12 Elm St"}'],
  ['a House with no Floors', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": []}}'],
  ['a Wall with a text length', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "open", "walls": [{"length": "120", "turn": "left"}]}]}]}}'],
  ['a Room with an unknown Closure', '{"format": "room-layout", "version": 1, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": [{"id": "r", "name": "Kitchen", "closure": "done", "walls": []}]}]}}'],
  ['a save-file from a newer version', '{"format": "room-layout", "version": 2, "house": {"id": "h", "name": "12 Elm St", "floors": [{"id": "f", "name": "Ground", "rooms": []}]}}'],
])('a malformed save-file (%s) is rejected with a clear message', (_, text) => {
  expect(() => parseSaveFile(text)).toThrow(/^This file is not a readable Room Layout save-file/)
})
