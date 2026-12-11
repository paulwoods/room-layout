import { expect, test } from 'vitest'
import { addFloor, addRoom, createHouse, deleteFloor, deleteRoom, lockRoom, updateRoom, type House, moveFloor, planOutline, referenceOutlines, renameFloor, rotateRoom } from './house'
import { deleteWall, insertWall, moveRoom, putStubWall, setClosure, setExternalThickness, setWall, setWallThickness } from './walls'
import { deleteOpening, putOpening } from './openings'
import { setRoom } from './testing'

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

const rectangle = [120, 60, 120].map(length => ({ length, turn: 'left' as const }))

function houseWithKitchen() {
  let house = createHouse('12 Elm St')
  house = addRoom(house, house.floors[0].id, 'Kitchen')
  return setRoom(house, house.floors[0].rooms[0].id, { walls: rectangle, closure: 'calculated' })
}

test('a new Room is placed at the origin, unrotated', () => {
  const kitchen = houseWithKitchen().floors[0].rooms[0]
  expect(kitchen.placement).toEqual({ x: 0, y: 0, rotation: 0 })
  expect(planOutline(kitchen).corners).toEqual([{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 60 }, { x: 0, y: 60 }])
})

test('a dragged Room keeps its position, to the nearest tenth of an inch, and is drawn there', () => {
  let house = houseWithKitchen()
  house = moveRoom(house, house.floors[0].rooms[0].id, 30.04, -12.36)
  const kitchen = house.floors[0].rooms[0]
  expect(kitchen.placement).toEqual({ x: 30, y: -12.4, rotation: 0 })
  expect(planOutline(kitchen).corners).toEqual([{ x: 30, y: -12.4 }, { x: 150, y: -12.4 }, { x: 150, y: 47.6 }, { x: 30, y: 47.6 }])
})

test('rotating a Room turns it 90° anticlockwise about its first Corner, back to unrotated after four turns', () => {
  let house = houseWithKitchen()
  const id = house.floors[0].rooms[0].id
  house = moveRoom(house, id, 10, 20)
  const kitchen = () => house.floors[0].rooms[0]
  house = rotateRoom(house, id)
  expect(kitchen().placement).toEqual({ x: 10, y: 20, rotation: 90 })
  expect(planOutline(kitchen()).corners).toEqual([{ x: 10, y: 20 }, { x: 10, y: 140 }, { x: -50, y: 140 }, { x: -50, y: 20 }])
  house = rotateRoom(house, id)
  expect(planOutline(kitchen()).corners).toEqual([{ x: 10, y: 20 }, { x: -110, y: 20 }, { x: -110, y: -40 }, { x: 10, y: -40 }])
  house = rotateRoom(house, id)
  expect(planOutline(kitchen()).corners).toEqual([{ x: 10, y: 20 }, { x: 10, y: -100 }, { x: 70, y: -100 }, { x: 70, y: 20 }])
  house = rotateRoom(house, id)
  expect(kitchen().placement.rotation).toBe(0)
  expect(planOutline(kitchen()).corners).toEqual([{ x: 10, y: 20 }, { x: 130, y: 20 }, { x: 130, y: 80 }, { x: 10, y: 80 }])
})

test("a reference Floor's Rooms are drawn on the shared origin, where they sit on their own Floor Plan", () => {
  let house = addFloor(houseWithKitchen(), 'First')
  const [ground, first] = house.floors
  house = moveRoom(house, ground.rooms[0].id, 10, 20)
  house = rotateRoom(house, ground.rooms[0].id)
  house = addRoom(house, first.id, 'Landing')
  expect(referenceOutlines(house, ground.id).map(o => o.corners)).toEqual([[{ x: 10, y: 20 }, { x: 10, y: 140 }, { x: -50, y: 140 }, { x: -50, y: 20 }]])
  expect(referenceOutlines(house, 'no such Floor')).toEqual([])
})

test('a locked Room cannot be changed or deleted until unlocked', () => {
  let house = houseWithKitchen()
  const id = house.floors[0].rooms[0].id
  house = putOpening(house, { id: 'o', kind: 'door', room: id, wall: 0, offset: 10, width: 30 })
  house = lockRoom(house, id, true)
  const locked = house
  for (const edit of [
    (h: House) => moveRoom(h, id, 50, 50),
    (h: House) => rotateRoom(h, id),
    (h: House) => updateRoom(h, id, { name: 'Den', ceilingHeight: 96 }),
    (h: House) => setWall(h, id, 0, { length: 1, turn: 'left' }),
    (h: House) => insertWall(h, id, 0, { length: 1, turn: 'left' }),
    (h: House) => deleteWall(h, id, 0),
    (h: House) => setClosure(h, id, 'open'),
    (h: House) => setWallThickness(h, id, 0, 8),
    (h: House) => setExternalThickness(h, id, 8),
    (h: House) => putOpening(h, { id: 'o', kind: 'door', room: id, wall: 0, offset: 20, width: 30 }),
    (h: House) => deleteOpening(h, 'o'),
    (h: House) => putStubWall(h, id, { id: 's', wall: 0, offset: 10, length: 20 }),
    (h: House) => deleteRoom(h, id),
  ]) expect(edit(house)).toEqual(locked)
  house = rotateRoom(moveRoom(lockRoom(house, id, false), id, 50, 50), id)
  expect(house.floors[0].rooms[0].placement).toEqual({ x: 50, y: 50, rotation: 90, locked: false })
})
