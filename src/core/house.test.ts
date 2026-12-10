import { expect, test } from 'vitest'
import { addFloor, addRoom, createHouse, deleteFloor, moveFloor, renameFloor, updateRoom } from './house'

test('a new House starts with one Floor', () => {
  const house = createHouse('12 Elm St')
  expect(house.name).toBe('12 Elm St')
  expect(house.floors.map(f => f.name)).toEqual(['Ground'])
})

test('a named Room added to a Floor starts open, with no Walls', () => {
  const house = createHouse('12 Elm St')
  const floor = house.floors[0]
  const updated = addRoom(house, floor.id, 'Kitchen')
  expect(updated.floors[0].rooms.map(r => [r.name, r.walls, r.closure])).toEqual([['Kitchen', [], 'open']])
  expect(house.floors[0].rooms).toEqual([])
})

test("updating a Room's Walls and closure changes only that Room", () => {
  let house = createHouse('12 Elm St')
  const floorId = house.floors[0].id
  house = addRoom(addRoom(house, floorId, 'Kitchen'), floorId, 'Hall')
  const [kitchen, hall] = house.floors[0].rooms
  const walls = [{ length: 120, turn: 'left' as const }, { length: 60, turn: 'left' as const }]
  const updated = updateRoom(house, kitchen.id, { walls, closure: 'calculated' })
  expect(updated.floors[0].rooms).toEqual([{ ...kitchen, walls, closure: 'calculated' }, hall])
})

test('Floors can be added and renamed', () => {
  let house = createHouse('12 Elm St')
  house = addFloor(house, 'First')
  house = renameFloor(house, house.floors[0].id, 'Basement')
  expect(house.floors.map(f => [f.name, f.rooms])).toEqual([['Basement', []], ['First', []]])
})

test('a Floor moves up or down one place, and stays put at either end', () => {
  let house = addFloor(addFloor(createHouse('12 Elm St'), 'First'), 'Attic')
  const names = () => house.floors.map(f => f.name)
  const id = (name: string) => house.floors.find(f => f.name === name)!.id
  house = moveFloor(house, id('Attic'), -1)
  expect(names()).toEqual(['Ground', 'Attic', 'First'])
  house = moveFloor(house, id('Ground'), -1)
  expect(names()).toEqual(['Ground', 'Attic', 'First'])
  house = moveFloor(house, id('Ground'), 1)
  expect(names()).toEqual(['Attic', 'Ground', 'First'])
  house = moveFloor(house, id('First'), 1)
  expect(names()).toEqual(['Attic', 'Ground', 'First'])
})

test('deleting a Floor removes it and its Rooms, but a House keeps its last Floor', () => {
  let house = addFloor(createHouse('12 Elm St'), 'First')
  const [ground, first] = house.floors
  house = addRoom(house, first.id, 'Bedroom')
  house = deleteFloor(house, first.id)
  expect(house.floors).toEqual([ground])
  expect(deleteFloor(house, ground.id).floors).toEqual([ground])
})
