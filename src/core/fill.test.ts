import { expect, test } from 'vitest'
import { addRoom, createHouse, type House } from './house'
import { fillGap, gapAt } from './fill'
import { floorWalls } from './walls'
import { setRoom } from './testing'

/** Rooms by name: [x, y, width, depth], each a closed rectangle placed with its first Corner at (x, y). */
function floorOf(rooms: Record<string, [number, number, number, number]>) {
  let house: House = createHouse('12 Elm St')
  const floorId = house.floors[0].id
  for (const [name, [x, y, width, depth]] of Object.entries(rooms)) {
    house = addRoom(house, floorId, name)
    const id = house.floors[0].rooms.at(-1)!.id
    house = setRoom(house, id, { walls: [width, depth, width].map(length => ({ length, turn: 'left' as const })), closure: 'calculated' })
    house = { ...house, floors: [{ ...house.floors[0], rooms: house.floors[0].rooms.map(r => (r.id === id ? { ...r, placement: { x, y, rotation: 0 } } : r)) }] }
  }
  return house
}

/** A 40 x 30 hall's worth of gap, ringed by four Rooms a Shared Wall away on each side; the north Room in two halves. */
const ringed = (extra: Record<string, [number, number, number, number]> = {}) => floorOf({
  West: [-104.5, -50, 100, 130],
  East: [44.5, -50, 100, 130],
  South: [0, -54.5, 40, 50],
  NorthA: [-10, 34.5, 30, 40],
  NorthB: [20, 34.5, 30, 40],
  ...extra,
})

test('a gap ringed by Walls fills to the Room a Shared Wall inside them', () => {
  const house = ringed()
  const gap = gapAt(house.floors[0], { x: 20, y: 15 })
  expect(gap).toMatchObject({ x: 0, y: 0, width: 40, depth: 30 })
  if ('error' in gap) return
  expect(gap.neighbours.length).toBe(5)
})

test('a side not backed all along, or with no Wall at all, cannot be filled', () => {
  // Without NorthB, the north side has a hole from x = 20 to 40.
  const holed = floorOf({ West: [-104.5, -50, 100, 130], East: [44.5, -50, 100, 130], South: [0, -54.5, 40, 50], NorthA: [-10, 34.5, 30, 40] })
  expect(gapAt(holed.floors[0], { x: 10, y: 15 })).toEqual({ error: "Open to the north: the Walls there don't cover the whole side." })
  expect(gapAt(holed.floors[0], { x: 30, y: 15 })).toEqual({ error: 'Open to the north: no Wall to fill against.' })
})

test('a Room standing in the gap stops the Fill', () => {
  const house = ringed({ Closet: [25, 5, 5, 5] })
  expect(gapAt(house.floors[0], { x: 10, y: 15 })).toEqual({ error: 'Another Room stands in the gap.' })
})

test('the filled Room shares a Wall with each neighbour', () => {
  const house = ringed()
  const gap = gapAt(house.floors[0], { x: 20, y: 15 })
  if ('error' in gap) throw new Error(gap.error)
  const { house: after, roomId } = fillGap(house, house.floors[0].id, gap, 'Hall')
  const hall = after.floors[0].rooms.find(r => r.id === roomId)!
  expect(hall).toMatchObject({ name: 'Hall', closure: 'measured', placement: { x: 0, y: 0, rotation: 0 } })
  expect(floorWalls(after.floors[0]).filter(w => w.room === roomId).every(w => w.shared)).toBe(true)
})

test('the filled Room takes its neighbours\' Ceiling height when they all share one', () => {
  const fill = (heights: (number | undefined)[]) => {
    let house = ringed()
    house.floors[0].rooms.forEach((r, i) => { house = setRoom(house, r.id, { ceilingHeight: heights[i] }) })
    const gap = gapAt(house.floors[0], { x: 20, y: 15 })
    if ('error' in gap) throw new Error(gap.error)
    const { house: after, roomId } = fillGap(house, house.floors[0].id, gap, 'Hall')
    return after.floors[0].rooms.find(r => r.id === roomId)!.ceilingHeight
  }
  expect(fill([96, 96, 96, 96, 96])).toBe(96)
  expect(fill([96, 96, 96, 96, 108])).toBeUndefined()
  expect(fill([96, 96, 96, 96, undefined])).toBeUndefined()
})
