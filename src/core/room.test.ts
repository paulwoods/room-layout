import { expect, test } from 'vitest'
import { closings, outline, type Wall } from './room'

const walls = (...lengths: number[]): Wall[] => lengths.map(length => ({ length, turn: 'left' }))

test('a rectangle closed by calculation gets a calculated last Wall', () => {
  const result = outline(walls(120, 60, 120), 'calculated')
  expect(result.closed).toBe(true)
  expect(result.walls.map(w => w.length)).toEqual([120, 60, 120, 60])
  expect(result.walls.map(w => w.calculated)).toEqual([false, false, false, true])
})

test('an L-shaped Room with a reflex Corner closed by calculation closes at 96', () => {
  const result = outline([
    { length: 120, turn: 'left' },
    { length: 60, turn: 'left' },
    { length: 48, turn: 'right' },
    { length: 36, turn: 'left' },
    { length: 72, turn: 'left' },
  ], 'calculated')
  expect(result.closed).toBe(true)
  expect(result.walls.at(-1)).toEqual({ length: 96, calculated: true })
  expect(result.corners).toEqual([
    { x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 60 }, { x: 72, y: 60 }, { x: 72, y: 96 }, { x: 0, y: 96 },
  ])
})

test('a Room still being measured is an open outline', () => {
  const result = outline(walls(120, 60), 'open')
  expect(result.closed).toBe(false)
  expect(result.corners).toEqual([{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 60 }])
})

test('a measured Room reports its Closure Gap and spreads it along the Walls by length', () => {
  // Walk ends at (1, 0): 1" gap. Corrections are running length / 359 of that gap.
  const result = outline(walls(120, 60, 119, 60), 'measured')
  expect(result.closed).toBe(true)
  expect(result.closureGap).toBe(1)
  expect(result.corners).toEqual([{ x: 0, y: 0 }, { x: 119.7, y: 0 }, { x: 119.5, y: 60 }, { x: 0.2, y: 60 }])
  expect(result.walls).toEqual(walls(120, 60, 119, 60).map(w => ({ length: w.length, calculated: false })))
})

test('a measured Room that closes exactly has no Closure Gap', () => {
  const result = outline(walls(120, 60, 120, 60), 'measured')
  expect(result.closureGap).toBe(0)
  expect(result.corners).toEqual([{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 60 }, { x: 0, y: 60 }])
})

test('a 135° Corner, as in a bay, turns the next Wall by 45°', () => {
  const result = outline([{ length: 100, turn: 'left', angle: 135 }, { length: 50, turn: 'left' }], 'open')
  expect(result.corners).toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 135.4, y: 35.4 }])
})

test('a measured angle turns right as well as left', () => {
  const result = outline([{ length: 100, turn: 'right', angle: 120 }, { length: 10, turn: 'left' }], 'open')
  // 60° turn to the right from east: heading -60°.
  expect(result.corners.at(-1)).toEqual({ x: 105, y: -8.7 })
})

test('a measured Room with a 45° corner cut by two 135° Corners closes on its true shape', () => {
  // A 110 × 60 rectangle with its corner cut 10 × 10; the cut is 14.1 (10√2 to a tenth).
  const result = outline([
    { length: 100, turn: 'left', angle: 135 },
    { length: 14.1, turn: 'left', angle: 135 },
    { length: 50, turn: 'left' },
    { length: 110, turn: 'left' },
    { length: 60, turn: 'left' },
  ], 'measured')
  expect(result.closureGap).toBe(0)
  expect(result.corners).toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 110, y: 10 }, { x: 110, y: 60 }, { x: 0, y: 60 }])
})

test('an open walk of two or three Walls can close by a calculated last Wall, or by measuring from three Walls', () => {
  expect(closings(walls(120, 60))).toEqual(['calculated'])
  expect(closings(walls(120, 60, 120))).toEqual(['calculated', 'measured'])
})

test('a walk that already returns to the first Corner cannot close by a calculated last Wall', () => {
  // Turning square back on this Wall at the first Corner walks east and then west to (0,0): the walk is home.
  const back = { length: 120, turn: 'left', angle: 0 } as const
  expect(closings([back, { length: 120, turn: 'left' }])).toEqual([])
})
