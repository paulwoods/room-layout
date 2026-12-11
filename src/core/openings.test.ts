import { expect, test } from 'vitest'
import { addRoom, createHouse, deleteRoom } from './house'
import { moveRoom } from './walls'
import { deleteOpening, floorOpenings, putOpening, roomBands, roomOpenings } from './openings'
import { setRoom } from './testing'

const rectangle = (width: number, depth: number) => [width, depth, width].map(length => ({ length, turn: 'left' as const }))

/** A 120 x 60 Kitchen at the origin, and a 60 x 60 Hall snapped 4.5" east of it: the Kitchen's Wall 2 and the Hall's Wall 4 are a Shared Wall. */
function kitchenAndHall() {
  let house = createHouse('12 Elm St')
  const floorId = house.floors[0].id
  house = addRoom(addRoom(house, floorId, 'Kitchen'), floorId, 'Hall')
  const [kitchen, hall] = house.floors[0].rooms.map(r => r.id)
  house = setRoom(house, kitchen, { walls: rectangle(120, 60), closure: 'calculated' })
  house = setRoom(house, hall, { walls: rectangle(60, 60), closure: 'calculated' })
  return { house: moveRoom(house, hall, 125, 10), kitchen, hall }
}

test('a Fireplace on a Shared Wall shows only in the Room it was entered from', () => {
  let { house, kitchen, hall } = kitchenAndHall()
  house = putOpening(house, { id: 'f', kind: 'fireplace', room: kitchen, wall: 1, offset: 10, width: 30 })
  const floor = house.floors[0]
  expect(roomOpenings(floor, kitchen).map(o => o.id)).toEqual(['f'])
  expect(roomOpenings(floor, hall)).toEqual([])
  expect(floorOpenings(floor)).toHaveLength(1)
})

test('a Door added from the kitchen side of a Shared Wall is recorded once and shows in both Rooms', () => {
  let { house, kitchen, hall } = kitchenAndHall()
  // The Kitchen's east Wall runs north from (120, 0); the Door spans y 10 to 40.
  house = putOpening(house, { id: 'd', kind: 'door', room: kitchen, wall: 1, offset: 10, width: 30 })
  const floor = house.floors[0]
  expect(floorOpenings(floor)).toHaveLength(1)
  expect(roomOpenings(floor, kitchen)).toEqual([{ id: 'd', kind: 'door', room: kitchen, wall: 1, offset: 10, width: 30, overflows: false }])
  // The Hall's west Wall runs south from (124.5, 70), so the same Door starts 30" along it.
  expect(roomOpenings(floor, hall)).toEqual([{ id: 'd', kind: 'door', room: hall, wall: 3, offset: 30, width: 30, overflows: false }])
})

test("a Window on a partly Shared Wall, past the end of the other Room's Wall, does not show in that Room", () => {
  let { house, kitchen, hall } = kitchenAndHall()
  // The Kitchen's east Wall runs y 0 to 60; the Hall's west Wall only covers y 10 to 70, so a Window at y 0 to 8 is not in it.
  house = putOpening(house, { id: 'w', kind: 'window', room: kitchen, wall: 1, offset: 0, width: 8 })
  expect(roomOpenings(house.floors[0], kitchen).map(o => o.id)).toEqual(['w'])
  expect(roomOpenings(house.floors[0], hall)).toEqual([])
})

test('the same Door edited from the hall side stays one Door, and the kitchen side sees the change', () => {
  let { house, kitchen, hall } = kitchenAndHall()
  house = putOpening(house, { id: 'd', kind: 'door', room: kitchen, wall: 1, offset: 10, width: 30 })
  house = putOpening(house, { ...roomOpenings(house.floors[0], hall)[0], width: 25 })
  expect(floorOpenings(house.floors[0])).toHaveLength(1)
  // Narrowed from the Hall's side, so its Kitchen-side start moves from 10" up to 15" up.
  expect(roomOpenings(house.floors[0], kitchen)).toEqual([{ id: 'd', kind: 'door', room: kitchen, wall: 1, offset: 15, width: 25, overflows: false }])
})

test('a Window on an External Wall is drawn across the 6.5" wall, with its width labelled, and only in its own Room', () => {
  let { house, kitchen, hall } = kitchenAndHall()
  // The Kitchen's south Wall runs east from (0, 0).
  house = putOpening(house, { id: 'w', kind: 'window', room: kitchen, wall: 0, offset: 30, width: 48 })
  expect(floorOpenings(house.floors[0])).toEqual([{
    id: 'w', kind: 'window', width: 48,
    band: [{ x: 30, y: 0 }, { x: 78, y: 0 }, { x: 78, y: -6.5 }, { x: 30, y: -6.5 }],
    at: { x: 54, y: -3.2 }, angle: 0,
  }])
  expect(roomOpenings(house.floors[0], hall)).toEqual([])
})

test('a Door in a Shared Wall is drawn across the gap between the two Rooms', () => {
  let { house, kitchen } = kitchenAndHall()
  house = putOpening(house, { id: 'd', kind: 'door', room: kitchen, wall: 1, offset: 10, width: 30 })
  expect(floorOpenings(house.floors[0])[0].band).toEqual([{ x: 120, y: 10 }, { x: 120, y: 40 }, { x: 124.5, y: 40 }, { x: 124.5, y: 10 }])
})

test('an Opening that runs past the end of its Wall is flagged, from either side', () => {
  let { house, kitchen, hall } = kitchenAndHall()
  // The Kitchen's east Wall is 60" long; 40 + 30 runs 10" past it.
  house = putOpening(house, { id: 'd', kind: 'door', room: kitchen, wall: 1, offset: 40, width: 30 })
  expect(roomOpenings(house.floors[0], kitchen)[0].overflows).toBe(true)
  expect(roomOpenings(house.floors[0], hall)[0].overflows).toBe(true)
  house = putOpening(house, { id: 'd', kind: 'door', room: kitchen, wall: 1, offset: 30, width: 30 })
  expect(roomOpenings(house.floors[0], kitchen)[0].overflows).toBe(false)
})

test('a deleted Opening is gone from both Rooms, and deleting a Room deletes its Openings', () => {
  let { house, kitchen, hall } = kitchenAndHall()
  house = putOpening(house, { id: 'd', kind: 'door', room: kitchen, wall: 1, offset: 10, width: 30 })
  house = putOpening(house, { id: 'w', kind: 'window', room: kitchen, wall: 0, offset: 30, width: 48 })
  const deleted = deleteOpening(house, 'd')
  expect(roomOpenings(deleted.floors[0], kitchen).map(o => o.id)).toEqual(['w'])
  expect(roomOpenings(deleted.floors[0], hall)).toEqual([])
  expect(deleteRoom(house, kitchen).floors[0].openings).toEqual([])
})

test("the Room drawing's wall and Opening bands are the Floor Plan's, in the Room's own coordinates", () => {
  let { house, kitchen, hall } = kitchenAndHall()
  house = putOpening(house, { id: 'd', kind: 'door', room: kitchen, wall: 1, offset: 10, width: 30 })
  const { walls, openings } = roomBands(house.floors[0], hall)
  // The Hall sits at (124.5, 10): its west Wall (Wall 4) runs y 60 to 0 in its own coordinates. Past the Kitchen's end (y 50) it is External;
  // the rest is Shared across the 4.5" gap.
  expect(walls.filter(w => w.wall === 3)).toMatchObject([
    { kind: 'external', band: [{ x: 0, y: 60 }, { x: 0, y: 50 }, { x: -6.5, y: 50 }, { x: -6.5, y: 66.5 }] },
    { kind: 'shared', band: [{ x: 0, y: 50 }, { x: 0, y: 0 }, { x: -4.5, y: 0 }, { x: -4.5, y: 50 }] },
  ])
  // The Kitchen's Door at plan y 10 to 40 cuts the same gap, at y 0 to 30 on the Hall's side.
  expect(openings).toMatchObject([{ id: 'd', band: [{ x: -4.5, y: 0 }, { x: -4.5, y: 30 }, { x: 0, y: 30 }, { x: 0, y: 0 }] }])
})
