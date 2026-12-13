import { expect, test } from 'vitest'
import { addRoom, createHouse, planOutline, type House } from './house'
import { putOpening } from './openings'
import { splitRoom } from './split'
import { floorWalls, putStubWall } from './walls'
import { setRoom } from './testing'

/** A 120 x 60 Living Room at (10, 20) turned 90°, every Wall measured. */
function living() {
  let house = createHouse('12 Elm St')
  house = addRoom(house, house.floors[0].id, 'Living')
  const id = house.floors[0].rooms[0].id
  house = setRoom(house, id, { walls: [120, 60, 120, 60].map(length => ({ length, turn: 'left' as const })), closure: 'measured', ceilingHeight: 96 })
  house = { ...house, floors: [{ ...house.floors[0], rooms: [{ ...house.floors[0].rooms[0], placement: { x: 10, y: 20, rotation: 90 } }] }] }
  return { house, id }
}

const split = (house: House, ...args: [string, number, number, string]) => {
  const out = splitRoom(house, ...args)
  if ('error' in out) throw new Error(out.error)
  return out
}

test('splitting across the first Wall keeps the near part and adds the far part a Shared Wall beyond it', () => {
  const { house, id } = living()
  const { house: after, newRoomId } = split(house, id, 0, 40, 'Dining')
  const [near, far] = after.floors[0].rooms
  expect(near).toMatchObject({ id, name: 'Living', ceilingHeight: 96, closure: 'measured', placement: { x: 10, y: 20, rotation: 90 } })
  expect(near.walls.map(w => w.length)).toEqual([40, 60, 40, 60])
  expect(far).toMatchObject({ id: newRoomId, name: 'Dining', ceilingHeight: 96, closure: 'measured' })
  expect(far.walls.map(w => w.length)).toEqual([75.5, 60, 75.5, 60])
  // Turned 90°, the far part starts 44.5" up the plan from the original's first Corner.
  expect(far.placement).toEqual({ x: 10, y: 64.5, rotation: 90 })
  expect(planOutline(far).corners).toEqual([{ x: 10, y: 64.5 }, { x: 10, y: 140 }, { x: -50, y: 140 }, { x: -50, y: 64.5 }])
  // The two parts face each other across a 4.5" Shared Wall.
  expect(floorWalls(after.floors[0]).some(w => w.shared && w.thickness === 4.5)).toBe(true)
})

test('splitting across another Wall starts each part at a Wall square with the plan', () => {
  const { house, id } = living()
  const { house: after } = split(house, id, 1, 20, 'Hall')
  const [near, far] = after.floors[0].rooms
  expect(planOutline(near).corners.length).toBe(4)
  expect(near.walls.map(w => w.length).sort()).toEqual([120, 120, 20, 20].sort())
  expect(far.walls.map(w => w.length).sort()).toEqual([120, 120, 35.5, 35.5].sort())
})

test('Openings and Stub Walls go with their part; one in the way refuses the Split', () => {
  const { house: h, id } = living()
  let house = putOpening(h, { id: 'door', kind: 'door', room: id, wall: 0, offset: 80, width: 30 })
  house = putOpening(house, { id: 'win', kind: 'window', room: id, wall: 2, offset: 10, width: 20 })
  house = putStubWall(house, id, { id: 'stub', wall: 1, offset: 10, length: 20 })
  const { house: after, newRoomId } = split(house, id, 0, 40, 'Dining')
  const openings = after.floors[0].openings!
  // The door was 80" along Wall 1; the far part's first Wall starts 44.5" along it.
  expect(openings.find(o => o.id === 'door')).toMatchObject({ room: newRoomId, wall: 0, offset: 35.5 })
  // Wall 3 runs back from the far end, so the window, 10–30" along it, is in the far part too, on its third Wall.
  expect(openings.find(o => o.id === 'win')).toMatchObject({ room: newRoomId, wall: 2, offset: 10 })
  expect(after.floors[0].rooms[1].stubWalls).toEqual([{ id: 'stub', wall: 1, offset: 10, length: 20 }])

  expect(splitRoom(house, id, 0, 90, 'Dining')).toEqual({ error: 'The new wall would pass through the Door on Wall 1.' })
  // The window is 10–30" along Wall 3; a new wall 15–19.5" along it would cut it.
  const windowed = putOpening(h, { id: 'win', kind: 'window', room: id, wall: 2, offset: 10, width: 20 })
  expect(splitRoom(windowed, id, 2, 15, 'Dining')).toEqual({ error: 'The new wall would pass through the Window on Wall 3.' })
  const stubbed = putStubWall(h, id, { id: 'long', wall: 3, offset: 20, length: 100 })
  expect(splitRoom(stubbed, id, 0, 50, 'Dining')).toEqual({ error: 'The new wall would pass through the Stub Wall on Wall 4.' })
})

test('a Split must leave room on both sides', () => {
  const { house, id } = living()
  expect(splitRoom(house, id, 0, 117, 'Dining')).toHaveProperty('error')
  expect(splitRoom(house, id, 0, 0, 'Dining')).toHaveProperty('error')
})
