import { expect, test } from 'vitest'
import { addRoom, createHouse } from './house'
import { parentRoute, parseRoute, placeTitle, resolve, routePath } from './route'

const house = createHouse('Smith St')
const floor = house.floors[0]
const withKitchen = addRoom(house, floor.id, 'Kitchen')
const kitchen = withKitchen.floors[0].rooms[0]

test('a path and its Route round-trip at every level', () => {
  for (const r of [{}, { house: 'h' }, { house: 'h', floor: 'f' }, { house: 'h', floor: 'f', room: 'r' }]) {
    expect(routePath(parseRoute(routePath(r)))).toBe(routePath(r))
  }
  expect(parseRoute('/house/h/floor/f/room/r')).toMatchObject({ house: 'h', floor: 'f', room: 'r' })
})

test('an unrecognised path is the Houses list', () => {
  expect(routePath(parseRoute('/nonsense'))).toBe('/')
  expect(routePath(parseRoute('/house/h/room/r'))).toBe('/')
})

test('the parent of a Room is its Floor, of a Floor its House, of a House the list', () => {
  expect(parentRoute({ house: 'h', floor: 'f', room: 'r' })).toEqual({ house: 'h', floor: 'f' })
  expect(parentRoute({ house: 'h', floor: 'f' })).toEqual({ house: 'h' })
  expect(parentRoute({ house: 'h' })).toEqual({})
})

test('resolve finds every level that exists', () => {
  const place = resolve([withKitchen], { house: house.id, floor: floor.id, room: kitchen.id })
  expect(place.missing).toBeUndefined()
  expect(place.room?.name).toBe('Kitchen')
  expect(placeTitle(place)).toBe(`Kitchen · ${floor.name} · Smith St`)
})

test('resolve stops at the deepest level that exists and names the missing one', () => {
  const noRoom = resolve([house], { house: house.id, floor: floor.id, room: 'gone' })
  expect(noRoom).toMatchObject({ missing: 'Room', route: { house: house.id, floor: floor.id } })
  expect(resolve([house], { house: house.id, floor: 'gone', room: 'gone' })).toMatchObject({ missing: 'Floor', route: { house: house.id } })
  expect(resolve([], { house: house.id })).toEqual({ route: {}, missing: 'House' })
})

test('the Houses list keeps the app name as its title', () => {
  expect(placeTitle(resolve([house], {}))).toBe('Room Layout')
})
