import { expect, test } from 'vitest'
import { createHouse } from './house'

test('a new House starts with one Floor', () => {
  const house = createHouse('12 Elm St')
  expect(house.name).toBe('12 Elm St')
  expect(house.floors.map(f => f.name)).toEqual(['Ground'])
})
