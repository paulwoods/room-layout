import { expect, test } from 'vitest'
import { addRoom, createHouse, updateRoom, type Room } from './house'
import { planLabels } from './labels'

const room = (changes: Partial<Room>): Room => ({ id: 'r', name: 'Kitchen', walls: [], closure: 'open', placement: { x: 0, y: 0, rotation: 0 }, ...changes })

test('a 120 × 60 rectangle has a floor area of 50 sq ft', () => {
  const walls = [120, 60, 120].map(length => ({ length, turn: 'left' as const }))
  expect(planLabels(room({ walls, closure: 'calculated' })).area).toBe(50)
})

test('an L-shaped Room has the area of its two rectangles: 120 × 60 plus 72 × 36 is 68 sq ft', () => {
  const walls = [
    { length: 120, turn: 'left' as const },
    { length: 60, turn: 'left' as const },
    { length: 48, turn: 'right' as const },
    { length: 36, turn: 'left' as const },
    { length: 72, turn: 'left' as const },
  ]
  expect(planLabels(room({ walls, closure: 'calculated' })).area).toBe(68)
})

test('a Room with a 10 × 10 corner cut at 135° loses 50 sq in: 110 × 60 less 50 is 45.5 sq ft', () => {
  const walls = [
    { length: 100, turn: 'left' as const, angle: 135 },
    { length: 14.1, turn: 'left' as const, angle: 135 },
    { length: 50, turn: 'left' as const },
    { length: 110, turn: 'left' as const },
    { length: 60, turn: 'left' as const },
  ]
  expect(planLabels(room({ walls, closure: 'measured' })).area).toBe(45.5)
})

test('a Room walked clockwise has the same positive area', () => {
  const walls = [120, 60, 120].map(length => ({ length, turn: 'right' as const }))
  expect(planLabels(room({ walls, closure: 'calculated' })).area).toBe(50)
})

test('an open Room has no area yet', () => {
  const walls = [120, 60].map(length => ({ length, turn: 'left' as const }))
  expect(planLabels(room({ walls })).area).toBeNull()
})

test('the name and ceiling height sit at the centre of the Room', () => {
  const walls = [120, 60, 120].map(length => ({ length, turn: 'left' as const }))
  const labels = planLabels(room({ walls, closure: 'calculated', ceilingHeight: 96.5 }))
  expect([labels.name, labels.ceilingHeight, labels.at]).toEqual(['Kitchen', 96.5, { x: 60, y: 30 }])
})

test("each Wall's length sits at its midpoint, its text turned along the Wall and kept upright", () => {
  const walls = [120, 60, 120].map(length => ({ length, turn: 'left' as const }))
  expect(planLabels(room({ walls, closure: 'calculated' })).walls).toEqual([
    { length: 120, at: { x: 60, y: 0 }, angle: 0 },
    { length: 60, at: { x: 120, y: 30 }, angle: 90 },
    { length: 120, at: { x: 60, y: 60 }, angle: 0 },
    { length: 60, at: { x: 0, y: 30 }, angle: 90 },
  ])
})

test('an open Room labels only the Walls entered so far', () => {
  const walls = [{ length: 100, turn: 'left' as const, angle: 135 }, { length: 50, turn: 'left' as const }]
  expect(planLabels(room({ walls })).walls).toEqual([
    { length: 100, at: { x: 50, y: 0 }, angle: 0 },
    { length: 50, at: { x: 117.7, y: 17.7 }, angle: 45 },
  ])
})

test("a Room's ceiling height is entered and edited without touching its Walls", () => {
  let house = createHouse('12 Elm St')
  house = addRoom(house, house.floors[0].id, 'Kitchen')
  const kitchen = house.floors[0].rooms[0]
  house = updateRoom(house, kitchen.id, { ceilingHeight: 96 })
  house = updateRoom(house, kitchen.id, { ceilingHeight: 97.5 })
  expect(house.floors[0].rooms[0]).toEqual({ ...kitchen, ceilingHeight: 97.5 })
})
