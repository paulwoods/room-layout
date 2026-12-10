import { expect, test } from 'vitest'
import { addRoom, createHouse, deleteRoom, moveRoom, rotateRoom, updateRoom } from './house'
import { record, redo, startHistory, undo } from './history'

test('undo reverts the last change and redo reapplies it', () => {
  const house = createHouse('12 Elm St')
  const withKitchen = addRoom(house, house.floors[0].id, 'Kitchen')
  let h = record(startHistory(house), withKitchen)
  h = undo(h)
  expect(h.present).toBe(house)
  h = redo(h)
  expect(h.present).toBe(withKitchen)
})

test('undo and redo with nothing to undo or redo change nothing', () => {
  const h = startHistory(createHouse('12 Elm St'))
  expect(undo(h)).toBe(h)
  expect(redo(h)).toBe(h)
})

test('a new change after undo drops the redo steps', () => {
  const house = createHouse('12 Elm St')
  const floorId = house.floors[0].id
  let h = record(startHistory(house), addRoom(house, floorId, 'Kitchen'))
  h = undo(h)
  h = record(h, addRoom(house, floorId, 'Hall'))
  expect(redo(h)).toBe(h)
})

test('undo steps back through Wall edits, rotations and placement drags one at a time', () => {
  let house = createHouse('12 Elm St')
  house = addRoom(house, house.floors[0].id, 'Kitchen')
  const id = house.floors[0].rooms[0].id
  const walled = updateRoom(house, id, { walls: [{ length: 120, turn: 'left' }] })
  const turned = rotateRoom(walled, id)
  const dragged = moveRoom(turned, id, 48.3, -12)
  let h = [walled, turned, dragged].reduce(record, startHistory(house))
  h = undo(h)
  expect(h.present).toBe(turned)
  h = undo(h)
  expect(h.present).toBe(walled)
  h = undo(h)
  expect(h.present).toBe(house)
})

test('undoing a Room deletion brings the Room back with its Walls and placement', () => {
  let house = createHouse('12 Elm St')
  const floorId = house.floors[0].id
  house = addRoom(addRoom(house, floorId, 'Kitchen'), floorId, 'Hall')
  const [kitchen, hall] = house.floors[0].rooms
  const walls = [{ length: 120, turn: 'left' as const }, { length: 96, turn: 'left' as const }]
  house = moveRoom(updateRoom(house, kitchen.id, { walls, closure: 'calculated' }), kitchen.id, 30, 40)
  const deleted = deleteRoom(house, kitchen.id)
  expect(deleted.floors[0].rooms).toEqual([hall])
  const restored = undo(record(startHistory(house), deleted)).present
  expect(restored.floors[0].rooms).toEqual([{ ...kitchen, walls, closure: 'calculated', placement: { x: 30, y: 40, rotation: 0 } }, hall])
})
