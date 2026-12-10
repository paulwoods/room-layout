import { expect, test } from 'vitest'
import { outline, type Wall } from './room'

const walls = (...spec: (number | null)[]): Wall[] => spec.map(length => ({ length, turn: 'left' }))

test('a rectangle with a blank last Wall closes with a calculated last Wall', () => {
  const result = outline(walls(120, 60, 120, null))
  expect(result.closed).toBe(true)
  expect(result.walls.map(w => w.length)).toEqual([120, 60, 120, 60])
  expect(result.walls.map(w => w.calculated)).toEqual([false, false, false, true])
})

test('an L-shaped Room with a reflex Corner and a blank last Wall closes at 96', () => {
  const result = outline([
    { length: 120, turn: 'left' },
    { length: 60, turn: 'left' },
    { length: 48, turn: 'right' },
    { length: 36, turn: 'left' },
    { length: 72, turn: 'left' },
    { length: null, turn: 'left' },
  ])
  expect(result.closed).toBe(true)
  expect(result.walls.at(-1)).toEqual({ length: 96, calculated: true })
  expect(result.corners).toEqual([
    { x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 60 }, { x: 72, y: 60 }, { x: 72, y: 96 }, { x: 0, y: 96 },
  ])
})

test('a Room still being measured is an open outline', () => {
  const result = outline(walls(120, 60))
  expect(result.closed).toBe(false)
  expect(result.corners).toEqual([{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 60 }])
})
