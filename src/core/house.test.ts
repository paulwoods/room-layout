import { expect, test } from 'vitest'
import { addRoom, createHouse, setWalls } from './house'

test('a new House starts with one Floor', () => {
  const house = createHouse('12 Elm St')
  expect(house.name).toBe('12 Elm St')
  expect(house.floors.map(f => f.name)).toEqual(['Ground'])
})

test('a named Room added to a Floor starts with no Walls', () => {
  const house = createHouse('12 Elm St')
  const floor = house.floors[0]
  const updated = addRoom(house, floor.id, 'Kitchen')
  expect(updated.floors[0].rooms.map(r => [r.name, r.walls])).toEqual([['Kitchen', []]])
  expect(house.floors[0].rooms).toEqual([])
})

test("setting a Room's Walls changes only that Room", () => {
  let house = createHouse('12 Elm St')
  const floorId = house.floors[0].id
  house = addRoom(addRoom(house, floorId, 'Kitchen'), floorId, 'Hall')
  const [kitchen, hall] = house.floors[0].rooms
  const updated = setWalls(house, kitchen.id, [{ length: 120, turn: 'left' }])
  expect(updated.floors[0].rooms).toEqual([{ ...kitchen, walls: [{ length: 120, turn: 'left' }] }, hall])
})
