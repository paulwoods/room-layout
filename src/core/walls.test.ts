import { expect, test } from 'vitest'
import { addRoom, createHouse, floorWalls, moveRoom, setWallThickness, updateRoom, type House } from './house'

const rectangle = (width: number, depth: number) => [width, depth, width].map(length => ({ length, turn: 'left' as const }))

/** A Floor with a 120 x 60 Kitchen at the origin and a 60 x 60 Hall waiting at the origin to be dropped. */
function kitchenAndHall() {
  let house = createHouse('12 Elm St')
  const floorId = house.floors[0].id
  house = addRoom(addRoom(house, floorId, 'Kitchen'), floorId, 'Hall')
  const [kitchen, hall] = house.floors[0].rooms
  house = updateRoom(house, kitchen.id, { walls: rectangle(120, 60), closure: 'calculated' })
  house = updateRoom(house, hall.id, { walls: rectangle(60, 60), closure: 'calculated' })
  return { house, kitchen: kitchen.id, hall: hall.id }
}

const room = (house: House, id: string) => house.floors[0].rooms.find(r => r.id === id)!
const walls = (house: House, id: string) => floorWalls(house.floors[0]).filter(w => w.room === id)

test('a Room dropped near a neighbour snaps parallel to it, 4.5" away', () => {
  const { house, kitchen, hall } = kitchenAndHall()
  // The Hall's west Wall lands 5" from the Kitchen's east Wall.
  const dropped = moveRoom(house, hall, 125, 10)
  expect(room(dropped, hall).placement).toEqual({ x: 124.5, y: 10, rotation: 0 })
  // Dropped overlapping it by 3", it is pushed back out to 4.5".
  expect(room(moveRoom(house, hall, 117, 10), hall).placement).toEqual({ x: 124.5, y: 10, rotation: 0 })
  expect(room(dropped, kitchen).placement).toEqual({ x: 0, y: 0, rotation: 0 })
})

test('a Room dropped far from every neighbour stays where it was dropped', () => {
  const { house, hall } = kitchenAndHall()
  expect(room(moveRoom(house, hall, 200, 10.3), hall).placement).toEqual({ x: 200, y: 10.3, rotation: 0 })
  // Beside the Kitchen but past its end: no Walls face each other.
  expect(room(moveRoom(house, hall, 125, 70), hall).placement).toEqual({ x: 125, y: 70, rotation: 0 })
})

test('a lone Room has only External Walls, each with a 6.5" outer face', () => {
  const { house, kitchen } = kitchenAndHall()
  const lone = { ...house.floors[0], rooms: [room(house, kitchen)] }
  expect(floorWalls(lone).map(w => [w.kind, w.thickness])).toEqual(Array(4).fill(['external', 6.5]))
  // The south Wall runs (0,0) to (120,0); its outer face is 6.5" further south, mitred at both Corners.
  expect(floorWalls(lone)[0].band).toEqual([{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 126.5, y: -6.5 }, { x: -6.5, y: -6.5 }])
})

test('facing Walls of snapped Rooms are a Shared Wall; every other Wall is External', () => {
  let { house, kitchen, hall } = kitchenAndHall()
  house = moveRoom(house, hall, 125, 10)
  expect(walls(house, kitchen).map(w => w.kind)).toEqual(['external', 'shared', 'external', 'external'])
  expect(walls(house, hall).map(w => w.kind)).toEqual(['external', 'external', 'external', 'shared'])
  const shared = walls(house, kitchen)[1]
  expect(shared.thickness).toBe(4.5)
  // The Shared Wall fills the gap between the two Rooms, where they overlap.
  expect(shared.band).toEqual([{ x: 120, y: 10 }, { x: 120, y: 60 }, { x: 124.5, y: 60 }, { x: 124.5, y: 10 }])
})

test('overriding one External Wall thickens just that wall', () => {
  const { house, kitchen } = kitchenAndHall()
  const before = walls(house, kitchen)
  const after = walls(setWallThickness(house, kitchen, 2, 10), kitchen)
  expect(after.map(w => w.thickness)).toEqual([6.5, 6.5, 10, 6.5])
  expect(after[2].band).toEqual([{ x: 120, y: 60 }, { x: 0, y: 60 }, { x: -6.5, y: 70 }, { x: 126.5, y: 70 }])
  expect(after[0]).toEqual(before[0])
})

test('overriding a Shared Wall moves the Room so the wall is that thick, and later drops snap to it', () => {
  let { house, kitchen, hall } = kitchenAndHall()
  house = setWallThickness(moveRoom(house, hall, 125, 10), hall, 3, 8)
  expect(room(house, hall).placement).toEqual({ x: 128, y: 10, rotation: 0 })
  expect(walls(house, kitchen)[1].thickness).toBe(8)
  expect(room(moveRoom(house, hall, 130, 20), hall).placement).toEqual({ x: 128, y: 20, rotation: 0 })
})
