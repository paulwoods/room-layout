import { expect, test } from 'vitest'
import { addRoom, createHouse, type House } from './house'
import { deleteStubWall, deleteWall, dropStranded, putStubWall, stubWallBands, floorWalls, insertWall, moveRoom, setClosure, setWall, SHARED_WALL_MAX } from './walls'
import { putOpening } from './openings'
import { setRoom } from './testing'

const rectangle = (width: number, depth: number) => [width, depth, width].map(length => ({ length, turn: 'left' as const }))

/** A Floor with a 120 x 60 Kitchen at the origin and a 60 x 60 Hall waiting at the origin to be dropped. */
function kitchenAndHall() {
  let house = createHouse('12 Elm St')
  const floorId = house.floors[0].id
  house = addRoom(addRoom(house, floorId, 'Kitchen'), floorId, 'Hall')
  const [kitchen, hall] = house.floors[0].rooms
  house = setRoom(house, kitchen.id, { walls: rectangle(120, 60), closure: 'calculated' })
  house = setRoom(house, hall.id, { walls: rectangle(60, 60), closure: 'calculated' })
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

/** The Kitchen and Hall, plus a 60 x 60 Den at (x, y); the Kitchen 120" deep when `deep`. */
function withDen(x: number, y: number, deep = false) {
  let { house, kitchen, hall } = kitchenAndHall()
  if (deep) house = setRoom(house, kitchen, { walls: rectangle(120, 120) })
  house = addRoom(house, house.floors[0].id, 'Den')
  const den = house.floors[0].rooms[2].id
  house = setRoom(house, den, { walls: rectangle(60, 60), closure: 'calculated' })
  return { house: place(house, den, x, y), kitchen, hall, den }
}

test('a Room dropped into a corner between two neighbours snaps 4.5" from both', () => {
  // The Kitchen runs x 0 to 120, y 0 to 120; the Den sits above where the Hall lands, from y 130.
  const { house, hall } = withDen(125, 130, true)
  // Dropped 6" east of the Kitchen and 6" below the Den: it moves west and up, to 4.5" from each.
  expect(room(moveRoom(house, hall, 126, 64), hall).placement).toEqual({ x: 124.5, y: 65.5, rotation: 0 })
})

test('a Room dropped between neighbours on opposite sides snaps to the nearer one only', () => {
  // The Kitchen ends at x 120; the Den starts at x 190. The 60" Hall dropped at x 126 is 6" from the Kitchen and 4" from the Den.
  const { house, hall } = withDen(190, 0)
  expect(room(moveRoom(house, hall, 126, 0), hall).placement).toEqual({ x: 125.5, y: 0, rotation: 0 })
})

test('a Room dropped against the Kitchen and a neighbour\'s 45° Wall snaps 4.5" from both at once', () => {
  // The Hall is a right triangle, (0,0) (60,0) (0,60): its 45° Wall faces north-east. The Den is a right triangle whose
  // 45° Wall faces south-west, along x + y = 190.8, clear of the Kitchen.
  let { house, hall, den } = withDen(110.4, 80.4)
  house = setRoom(house, hall, { walls: [{ length: 60, turn: 'left', angle: 45 }, { length: 84.9, turn: 'left', angle: 45 }], closure: 'calculated' })
  house = setRoom(house, den, { walls: [{ length: 60, turn: 'right' }, { length: 60, turn: 'right', angle: 45 }], closure: 'calculated' })
  // Dropped 6" east of the Kitchen and 2.7" off the Den: snapping west alone would leave the 45° gap wrong, and
  // snapping along each Wall in turn would pull it off the Kitchen. Both come out 4.5".
  const dropped = moveRoom(house, hall, 126, 1)
  expect(room(dropped, hall).placement).toEqual({ x: 124.5, y: -0.1, rotation: 0 })
  expect(floorWalls(dropped.floors[0]).filter(w => w.room === hall && w.shared).map(w => w.thickness)).toEqual([4.5, 4.5])
})

test('a Room dropped far from every neighbour stays where it was dropped', () => {
  const { house, hall } = kitchenAndHall()
  expect(room(moveRoom(house, hall, 200, 10.3), hall).placement).toEqual({ x: 200, y: 10.3, rotation: 0 })
  // Beside the Kitchen but past its end: no Walls face each other.
  expect(room(moveRoom(house, hall, 125, 70), hall).placement).toEqual({ x: 125, y: 70, rotation: 0 })
})

test('a lone Room has no Shared Walls, each Wall with a 4.5" outer face', () => {
  const { house, kitchen } = kitchenAndHall()
  const lone = { ...house.floors[0], rooms: [room(house, kitchen)] }
  expect(floorWalls(lone).map(w => [w.shared, w.thickness])).toEqual(Array(4).fill([false, 4.5]))
  // The south Wall runs (0,0) to (120,0); its outer face is 4.5" further south, mitred at both Corners.
  expect(floorWalls(lone)[0].band).toEqual([{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 124.5, y: -4.5 }, { x: -4.5, y: -4.5 }])
})

test('facing Walls of snapped Rooms are a Shared Wall; every other Wall stands alone', () => {
  let { house, kitchen, hall } = kitchenAndHall()
  house = moveRoom(house, hall, 125, 10)
  // The Hall starts 10" up the Kitchen's east Wall, so the Walls' unshared ends stand alone.
  expect(walls(house, kitchen).map(w => [w.wall, w.shared])).toEqual([[0, false], [1, false], [1, true], [2, false], [3, false]])
  expect(walls(house, hall).map(w => [w.wall, w.shared])).toEqual([[0, false], [1, false], [2, false], [3, false], [3, true]])
  const shared = walls(house, kitchen)[2]
  expect(shared.thickness).toBe(4.5)
  // The Shared Wall fills the gap between the two Rooms, where they overlap.
  expect(shared.band).toEqual([{ x: 120, y: 10 }, { x: 120, y: 60 }, { x: 124.5, y: 60 }, { x: 124.5, y: 10 }])
})

/** Put a Room at an exact placement, without snapping. */
const place = (house: House, id: string, x: number, y: number): House => ({
  ...house,
  floors: house.floors.map(f => ({ ...f, rooms: f.rooms.map(r => (r.id === id ? { ...r, placement: { ...r.placement, x, y } } : r)) })),
})

test('a 120" Wall facing a 60" neighbour is a Shared Wall over the overlap and stands alone over the rest', () => {
  let { house, kitchen, hall } = kitchenAndHall()
  // The Hall sits 4.5" south of the Kitchen's 120" south Wall, under its western half.
  house = moveRoom(house, hall, 0, -63)
  expect(room(house, hall).placement).toEqual({ x: 0, y: -64.5, rotation: 0 })
  const south = walls(house, kitchen).filter(w => w.wall === 0)
  expect(south).toEqual([
    { room: kitchen, wall: 0, shared: true, thickness: 4.5, band: [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: -4.5 }, { x: 0, y: -4.5 }] },
    { room: kitchen, wall: 0, shared: false, thickness: 4.5, band: [{ x: 60, y: 0 }, { x: 120, y: 0 }, { x: 124.5, y: -4.5 }, { x: 60, y: -4.5 }] },
  ])
  // The west Wall's outer face stops square at the Shared Wall instead of mitring into it.
  expect(walls(house, kitchen).find(w => w.wall === 3)!.band).toEqual([{ x: 0, y: 60 }, { x: 0, y: 0 }, { x: -4.5, y: 0 }, { x: -4.5, y: 64.5 }])
  expect(walls(house, hall).find(w => w.wall === 2)!.shared).toBe(true)
})

test(`facing Walls up to ${SHARED_WALL_MAX}" apart are a Shared Wall; further apart, each stands alone`, () => {
  const { house, kitchen, hall } = kitchenAndHall()
  const at12 = place(house, hall, 132, 0)
  expect(walls(at12, kitchen)[1]).toMatchObject({ shared: true, thickness: 12 })
  const at15 = place(house, hall, 135, 0)
  expect(walls(at15, kitchen)[1]).toMatchObject({ shared: false, thickness: 4.5 })
  expect(walls(at15, hall).map(w => w.shared)).toEqual(Array(4).fill(false))
})

test('inserting a Wall keeps Openings on the Walls they were on', () => {
  let { house, kitchen } = kitchenAndHall()
  house = putOpening(putOpening(house, { id: 'a', kind: 'door', room: kitchen, wall: 1, offset: 5, width: 30 }),
    { id: 'b', kind: 'window', room: kitchen, wall: 3, offset: 5, width: 20 })
  house = insertWall(house, kitchen, 1, { length: 30, turn: 'left' })
  expect(room(house, kitchen).walls.map(w => w.length)).toEqual([120, 30, 60, 120])
  expect(house.floors[0].openings!.map(o => [o.id, o.wall])).toEqual([['a', 2], ['b', 4]])
})

test('replacing a Wall keeps its Openings where they were', () => {
  let { house, kitchen } = kitchenAndHall()
  house = putOpening(house, { id: 'a', kind: 'door', room: kitchen, wall: 1, offset: 5, width: 30 })
  house = setWall(house, kitchen, 1, { length: 40, turn: 'right' })
  expect(room(house, kitchen).walls[1]).toEqual({ length: 40, turn: 'right' })
  expect(house.floors[0].openings!.map(o => o.wall)).toEqual([1])
})

test("deleting a Wall deletes its Openings, and moves the later Walls' ones down", () => {
  let { house, kitchen, hall } = kitchenAndHall()
  house = putOpening(putOpening(putOpening(house, { id: 'a', kind: 'door', room: kitchen, wall: 1, offset: 5, width: 30 }),
    { id: 'b', kind: 'window', room: kitchen, wall: 3, offset: 5, width: 20 }),
    { id: 'c', kind: 'window', room: hall, wall: 1, offset: 5, width: 20 })
  house = deleteWall(house, kitchen, 1)
  expect(room(house, kitchen)).toMatchObject({ walls: [{ length: 120 }, { length: 120 }], closure: 'calculated' })
  expect(house.floors[0].openings!.map(o => [o.id, o.wall])).toEqual([['b', 2], ['c', 1]])
  // Too few Walls left to close: the Room reopens.
  expect(room(deleteWall(house, kitchen, 0), kitchen).closure).toBe('open')
})

test('a calculated Room whose remaining walk returns to the first Corner reopens, and an Opening on the calculated Wall goes with it', () => {
  let { house, kitchen } = kitchenAndHall()
  // East, back west to the origin, then east again: the second Wall's walk is already home.
  house = setRoom(house, kitchen, {
    walls: [
      { length: 120, turn: 'left', angle: 0 },
      { length: 120, turn: 'left', angle: 0 },
      { length: 120, turn: 'left' },
    ],
    closure: 'calculated',
  })
  house = putOpening(house, { id: 'a', kind: 'window', room: kitchen, wall: 3, offset: 5, width: 20 })
  house = deleteWall(house, kitchen, 2)
  expect(room(house, kitchen)).toMatchObject({ walls: [{ length: 120 }, { length: 120 }], closure: 'open' })
  expect(house.floors[0].openings).toEqual([])
})

test('reopening a calculated Room drops the Door on its calculated Wall', () => {
  let { house, kitchen } = kitchenAndHall()
  // The Kitchen's fourth Wall, the calculated one, runs south from (0, 60).
  house = putOpening(putOpening(house, { id: 'a', kind: 'door', room: kitchen, wall: 3, offset: 5, width: 30 }),
    { id: 'b', kind: 'window', room: kitchen, wall: 1, offset: 5, width: 20 })
  house = setClosure(house, kitchen, 'open')
  expect(room(house, kitchen)).toMatchObject({ closure: 'open' })
  expect(house.floors[0].openings!.map(o => o.id)).toEqual(['b'])
})

test("closing a Room changes only that Room, and only to a Closure its Walls support", () => {
  let { house, kitchen, hall } = kitchenAndHall()
  const two = [{ length: 120, turn: 'left' as const }, { length: 60, turn: 'left' as const }]
  house = setRoom(house, kitchen, { walls: two, closure: 'open' })
  // Two Walls can be closed by a calculated third, but not with every Wall measured.
  expect(setClosure(house, kitchen, 'measured')).toBe(house)
  const closed = setClosure(house, kitchen, 'calculated')
  expect(closed.floors[0].rooms).toEqual([{ ...room(house, kitchen), closure: 'calculated' }, room(house, hall)])
  // East, then straight back to the origin: there is no last Wall left to calculate.
  const home = setRoom(house, kitchen, { walls: [{ length: 120, turn: 'left', angle: 0 }, { length: 120, turn: 'left' }] })
  expect(setClosure(home, kitchen, 'calculated')).toBe(home)
})

test('a Door or Window on a Wall the Room does not have is refused', () => {
  const { house, kitchen } = kitchenAndHall()
  // The Kitchen has four Walls, the last one calculated: Walls 0 to 3.
  expect(putOpening(house, { id: 'a', kind: 'door', room: kitchen, wall: 4, offset: 5, width: 30 })).toBe(house)
  expect(putOpening(house, { id: 'a', kind: 'door', room: kitchen, wall: 3, offset: 5, width: 30 }).floors[0].openings).toHaveLength(1)
})

test('a House saved with a Door stranded past a Room\'s last Wall loads without it', () => {
  let { house, kitchen, hall } = kitchenAndHall()
  house = putOpening(putOpening(house, { id: 'a', kind: 'door', room: kitchen, wall: 3, offset: 5, width: 30 }),
    { id: 'b', kind: 'window', room: hall, wall: 3, offset: 5, width: 20 })
  // As the old Reopen button left it: open, so its calculated fourth Wall is gone.
  house = setRoom(house, kitchen, { closure: 'open' })
  const loaded = dropStranded(house)
  expect(loaded.floors[0].openings!.map(o => o.id)).toEqual(['b'])
  expect(room(loaded, hall)).toEqual(room(house, hall))
})

test('a Stub Wall stands square off its Wall into the Room, 4.5" thick, its near face the given distance from the Corner', () => {
  let { house, kitchen } = kitchenAndHall()
  // The Kitchen's south Wall (Wall 1) runs east along y 0; inside is north. Its west Wall (Wall 4) runs south along x 0; inside is east.
  house = putStubWall(house, kitchen, { id: 's', wall: 0, offset: 40, length: 24 })
  house = putStubWall(house, kitchen, { id: 'w', wall: 3, offset: 0, length: 30 })
  expect(stubWallBands(room(house, kitchen))).toEqual([
    { id: 's', length: 24, band: [{ x: 40, y: 0 }, { x: 44.5, y: 0 }, { x: 44.5, y: 24 }, { x: 40, y: 24 }], at: { x: 42.3, y: 12 }, angle: 90, overflows: false },
    { id: 'w', length: 30, band: [{ x: 0, y: 60 }, { x: 0, y: 55.5 }, { x: 30, y: 55.5 }, { x: 30, y: 60 }], at: { x: 15, y: 57.8 }, angle: 0, overflows: false },
  ])
  // Placed so it runs past the end of its Wall: flagged, still kept.
  house = putStubWall(house, kitchen, { id: 's', wall: 0, offset: 118, length: 24 })
  expect(stubWallBands(room(house, kitchen)).find(b => b.id === 's')!.overflows).toBe(true)
  expect(room(deleteStubWall(house, kitchen, 's'), kitchen).stubWalls!.map(s => s.id)).toEqual(['w'])
})

test("Stub Walls follow their Wall's index as Walls are inserted and deleted, and one on a Wall the Room does not have is refused", () => {
  let { house, kitchen } = kitchenAndHall()
  house = putStubWall(house, kitchen, { id: 's', wall: 1, offset: 10, length: 20 })
  expect(putStubWall(house, kitchen, { id: 'x', wall: 9, offset: 0, length: 20 })).toBe(house)
  house = insertWall(house, kitchen, 0, { length: 10, turn: 'left' })
  expect(room(house, kitchen).stubWalls).toEqual([{ id: 's', wall: 2, offset: 10, length: 20 }])
  house = deleteWall(house, kitchen, 2)
  expect(room(house, kitchen).stubWalls).toEqual([])
})
