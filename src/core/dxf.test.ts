import { expect, test } from 'vitest'
import { floorDxf } from './dxf'
import { addFloor, addRoom, createHouse, rotateRoom, type House } from './house'
import { moveRoom, putStubWall } from './walls'
import { putOpening } from './openings'
import { setRoom } from './testing'

const rectangle = (width: number, depth: number) => [width, depth, width].map(length => ({ length, turn: 'left' as const }))

interface Entity { type: string; codes: [number, string][] }

/** Parse ASCII DXF into its group-code pairs, then the ENTITIES section into entities, with each POLYLINE's VERTEXes folded in. */
function parse(dxf: string) {
  const lines = dxf.split(/\r?\n/)
  const pairs: [number, string][] = []
  for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([Number(lines[i].trim()), lines[i + 1]])
  const header = pairs.slice(pairs.findIndex(([c, v]) => c === 2 && v === 'HEADER'))
  const at = (name: string) => header[header.findIndex(([c, v]) => c === 9 && v === name) + 1][1]
  const layers = pairs.filter(([c], i) => c === 2 && pairs[i - 1]?.[1] === 'LAYER' && pairs[i - 1]?.[0] === 0).map(([, v]) => v)
  const start = pairs.findIndex(([c, v]) => c === 2 && v === 'ENTITIES')
  const entities: Entity[] = []
  for (const [c, v] of pairs.slice(start + 1)) {
    if (c === 0 && v === 'ENDSEC') break
    if (c === 0) entities.push({ type: v, codes: [] })
    else entities[entities.length - 1].codes.push([c, v])
  }
  const polylines: { layer: string; closed: boolean; points: { x: number; y: number }[] }[] = []
  const texts: { layer: string; text: string; x: number; y: number; angle: number }[] = []
  const get = (e: Entity, code: number) => e.codes.find(([c]) => c === code)?.[1]
  for (const e of entities) {
    if (e.type === 'POLYLINE') polylines.push({ layer: get(e, 8)!, closed: (Number(get(e, 70)) & 1) === 1, points: [] })
    if (e.type === 'VERTEX') polylines[polylines.length - 1].points.push({ x: Number(get(e, 10)), y: Number(get(e, 20)) })
    if (e.type === 'TEXT') texts.push({ layer: get(e, 8)!, text: get(e, 1)!, x: Number(get(e, 11)), y: Number(get(e, 21)), angle: Number(get(e, 50) ?? 0) })
  }
  return { insunits: at('$INSUNITS'), layers, polylines, texts, on: (layer: string) => polylines.filter(p => p.layer === layer) }
}

/** A 120 x 60 Kitchen at the origin, and a 60 x 60 Hall snapped 4.5" east of it, with a 30" Door in the Shared Wall between them. */
function kitchenAndHall(): House {
  let house = createHouse('12 Elm St')
  const floorId = house.floors[0].id
  house = addRoom(addRoom(house, floorId, 'Kitchen'), floorId, 'Hall')
  const [kitchen, hall] = house.floors[0].rooms.map(r => r.id)
  house = setRoom(house, kitchen, { walls: rectangle(120, 60), closure: 'calculated', ceilingHeight: 96 })
  house = setRoom(house, hall, { walls: rectangle(60, 60), closure: 'calculated' })
  house = moveRoom(house, hall, 125, 10)
  return putOpening(house, { id: 'd', kind: 'door', room: kitchen, wall: 1, offset: 10, width: 30 })
}

test('the DXF declares inches and has a layer for each kind of geometry and label', () => {
  const dxf = parse(floorDxf(kitchenAndHall().floors[0]))
  expect(dxf.insunits).toBe('1')
  expect(dxf.layers).toEqual(expect.arrayContaining([
    'ROOMS', 'EXTERNAL-WALLS', 'SHARED-WALLS', 'DOORS', 'WINDOWS',
    'ROOM-NAMES', 'WALL-LENGTHS', 'AREAS', 'CEILING-HEIGHTS', 'OPENING-WIDTHS',
  ]))
})

test('each Room is a closed polyline on the rooms layer at its plan position', () => {
  const rooms = parse(floorDxf(kitchenAndHall().floors[0])).on('ROOMS')
  expect(rooms).toEqual([
    { layer: 'ROOMS', closed: true, points: [{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 60 }, { x: 0, y: 60 }] },
    { layer: 'ROOMS', closed: true, points: [{ x: 124.5, y: 10 }, { x: 184.5, y: 10 }, { x: 184.5, y: 70 }, { x: 124.5, y: 70 }] },
  ])
})

test('a Shared Wall is drawn once, and each External Wall on its own layer', () => {
  const dxf = parse(floorDxf(kitchenAndHall().floors[0]))
  expect(dxf.on('SHARED-WALLS')).toHaveLength(1)
  // The Shared Wall fills the 4.5" gap where the Kitchen and Hall overlap, y 10 to 60.
  const xs = dxf.on('SHARED-WALLS')[0].points.map(p => p.x), ys = dxf.on('SHARED-WALLS')[0].points.map(p => p.y)
  expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([120, 124.5, 10, 60])
  // Three whole External Walls each, plus the unshared ends of the Kitchen's east Wall and the Hall's west Wall.
  expect(dxf.on('EXTERNAL-WALLS')).toHaveLength(8)
})

test('a Door in a Shared Wall appears once, across the wall, with its width labelled', () => {
  const dxf = parse(floorDxf(kitchenAndHall().floors[0]))
  expect(dxf.on('DOORS')).toEqual([
    { layer: 'DOORS', closed: true, points: [{ x: 120, y: 10 }, { x: 120, y: 40 }, { x: 124.5, y: 40 }, { x: 124.5, y: 10 }] },
  ])
  expect(dxf.texts.filter(t => t.layer === 'OPENING-WIDTHS')).toEqual([{ layer: 'OPENING-WIDTHS', text: '30.0"', x: 122.3, y: 25, angle: 90 }])
})

test('a Window is on the windows layer', () => {
  let house = kitchenAndHall()
  house = putOpening(house, { id: 'w', kind: 'window', room: house.floors[0].rooms[0].id, wall: 0, offset: 40, width: 36 })
  expect(parse(floorDxf(house.floors[0])).on('WINDOWS')).toHaveLength(1)
})

test('an Archway is on the archways layer', () => {
  let house = kitchenAndHall()
  house = putOpening(house, { id: 'a', kind: 'archway', room: house.floors[0].rooms[0].id, wall: 0, offset: 40, width: 36 })
  const dxf = parse(floorDxf(house.floors[0]))
  expect(dxf.layers).toContain('ARCHWAYS')
  expect(dxf.on('ARCHWAYS')).toHaveLength(1)
})

test('a Fireplace is on the fireplaces layer', () => {
  let house = kitchenAndHall()
  house = putOpening(house, { id: 'f', kind: 'fireplace', room: house.floors[0].rooms[0].id, wall: 0, offset: 40, width: 36 })
  const dxf = parse(floorDxf(house.floors[0]))
  expect(dxf.layers).toContain('FIREPLACES')
  expect(dxf.on('FIREPLACES')).toHaveLength(1)
})

test('a Stub Wall is on the stub walls layer at its plan position, its length on the wall lengths layer', () => {
  let house = kitchenAndHall()
  // The Hall sits at (124.5, 10); a 20" Stub Wall stands north off its south Wall, 10" from the Corner.
  house = putStubWall(house, house.floors[0].rooms[1].id, { id: 's', wall: 0, offset: 10, length: 20 })
  const dxf = parse(floorDxf(house.floors[0]))
  expect(dxf.on('STUB-WALLS')).toEqual([{ layer: 'STUB-WALLS', closed: true, points: [{ x: 134.5, y: 10 }, { x: 139, y: 10 }, { x: 139, y: 30 }, { x: 134.5, y: 30 }] }])
  expect(dxf.texts).toContainEqual({ layer: 'WALL-LENGTHS', text: '20.0"', x: 136.8, y: 20, angle: 90 })
})

test('each kind of label is on its own layer, at plan position', () => {
  const texts = parse(floorDxf(kitchenAndHall().floors[0])).texts
  const on = (layer: string) => texts.filter(t => t.layer === layer).map(({ text, x, y, angle }) => ({ text, x, y, angle }))
  expect(on('ROOM-NAMES').map(t => t.text)).toEqual(['Kitchen', 'Hall'])
  expect(on('ROOM-NAMES')[1]).toMatchObject({ x: 154.5, y: 40 })
  expect(on('AREAS').map(t => t.text)).toEqual(['50.0 sq ft', '25.0 sq ft'])
  expect(on('CEILING-HEIGHTS').map(t => t.text)).toEqual(['96.0" ceiling'])
  // The Hall's west Wall, back down at x 124.5, reads upright.
  expect(on('WALL-LENGTHS')).toContainEqual({ text: '60.0"', x: 124.5, y: 40, angle: 90 })
  expect(on('WALL-LENGTHS')).toHaveLength(8)
})

test('a rotated Room has its wall length labels turned with it', () => {
  let house = kitchenAndHall()
  house = rotateRoom(house, house.floors[0].rooms[0].id)
  const lengths = parse(floorDxf(house.floors[0])).texts.filter(t => t.layer === 'WALL-LENGTHS' && t.text === '120.0"')
  // The Kitchen's first Wall now runs north from the origin.
  expect(lengths).toContainEqual(expect.objectContaining({ x: 0, y: 60, angle: 90 }))
})

test('two Floors use the shared origin, so a stairwell at the same plan position lines up', () => {
  let house = kitchenAndHall()
  house = addFloor(house, 'First')
  const [ground, first] = house.floors.map(f => f.id)
  house = addRoom(house, ground, 'Stairwell')
  house = addRoom(house, first, 'Stairwell')
  for (const f of house.floors) {
    const stair = f.rooms.find(r => r.name === 'Stairwell')!
    house = setRoom(house, stair.id, { walls: rectangle(36, 120), closure: 'calculated' })
  }
  house = moveRoom(house, house.floors[0].rooms[2].id, 300, 0)
  house = moveRoom(house, house.floors[1].rooms[0].id, 300, 0)
  const stair = (i: number) => parse(floorDxf(house.floors[i])).on('ROOMS').at(-1)
  expect(stair(1)).toEqual(stair(0))
  expect(stair(0)!.points[0]).toEqual({ x: 300, y: 0 })
})
