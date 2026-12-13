import { expect, test } from 'vitest'
import type { Floor, Room } from './house'
import { floorPlanBody, floorPlanSvg } from './planSvg'
import { ALL_SHOWN, wallText } from './labels'

/** A minimal SVG reader for these tests: each element's name, attributes and own text. */
function parse(svg: string) {
  return [...svg.matchAll(/<(\w+)((?:\s+[\w:-]+="[^"]*")*)\s*\/?>([^<]*)/g)].map(([, name, attrs, text]) => ({
    name,
    attrs: Object.fromEntries([...attrs.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])),
    text,
  }))
}

const room = (id: string, name: string, x: number, y: number): Room => ({
  id, name, closure: 'calculated', placement: { x, y, rotation: 0 },
  walls: [120, 60, 120].map(length => ({ length, turn: 'left' as const })),
})

const floor: Floor = { id: 'g', name: 'Ground', rooms: [room('k', 'Kitchen', 0, 0), room('d', 'Dining & Sitting', 0, 64.5)] }
// The download as it was before it followed the screen's controls: every label but Wall numbers.
const BARE = { ...ALL_SHOWN, wallNumber: false }
const svg = (f: Floor) => floorPlanSvg(f, BARE).svg
const texts = (f: Floor, cls: string) => parse(svg(f)).filter(e => e.name === 'text' && e.attrs.class === cls)

test('the Floor Plan SVG draws each Room outline in plan inches, with plan y pointing up', () => {
  const outlines = parse(svg(floor)).filter(e => e.name === 'polygon' && e.attrs.class === 'room')
  expect(outlines.map(e => e.attrs.points)).toEqual([
    '0,0 120,0 120,-60 0,-60',
    '0,-64.5 120,-64.5 120,-124.5 0,-124.5',
  ])
})

test('the Floor Plan SVG labels each Room with its name at its centre', () => {
  expect(texts(floor, 'name').map(e => [e.text, e.attrs.x, e.attrs.y])).toEqual([
    ['Kitchen', '60', '-30'],
    ['Dining &amp; Sitting', '60', '-94.5'],
  ])
})

test('the Floor Plan SVG labels each Room with its floor area and ceiling height under its name', () => {
  const f: Floor = { ...floor, rooms: [{ ...room('k', 'Kitchen', 0, 0), ceilingHeight: 96 }] }
  expect(texts(f, 'area').map(e => e.text)).toEqual(['50.0 sq ft'])
  expect(texts(f, 'ceiling').map(e => e.text)).toEqual(['Ceiling 96.0″'])
  const [name, area, ceiling] = ['name', 'area', 'ceiling'].map(c => Number(texts(f, c)[0].attrs.y))
  expect(name < area && area < ceiling).toBe(true)
})

test("the Floor Plan SVG labels each Wall's length by its midpoint, just inside the Room, turned with the Room and kept upright", () => {
  const turned: Floor = { ...floor, rooms: [{ ...room('k', 'Kitchen', 0, 0), placement: { x: 0, y: 0, rotation: 90 } }] }
  // Turned 90°, the Kitchen spans x -60 to 0 and y 0 to 120; each label sits 2.6" (0.6 of the 4.4" font) in from its Wall.
  expect(texts(turned, 'length').map(e => [e.text, e.attrs.transform])).toEqual([
    ['120.0″', 'translate(-2.6 -60) rotate(-90)'],
    ['60.0″', 'translate(-30 -117.4) rotate(0)'],
    ['120.0″', 'translate(-57.4 -60) rotate(-90)'],
    ['60.0″', 'translate(-30 -2.6) rotate(0)'],
  ])
})

test("the Floor Plan on screen numbers each Wall's length, matching the Room's wall list", () => {
  const texts = (body: string) => parse(body).filter(e => e.name === 'text' && e.attrs.class === 'length')
  // Wall 4 is the calculated closing Wall.
  const one: Floor = { ...floor, rooms: [room('k', 'Kitchen', 0, 0)] }
  expect(texts(floorPlanBody(one, [], ALL_SHOWN)).map(e => e.text)).toEqual(['1) 120.0″', '2) 60.0″', '3) 120.0″', '4) 60.0″'])
})

test('the Floor Plan SVG labels each Opening with its width', () => {
  const withDoor: Floor = { ...floor, openings: [{ id: 'o', kind: 'door', room: 'k', wall: 0, offset: 10, width: 30 }] }
  expect(texts(withDoor, 'width').map(e => e.text)).toEqual(['30.0″'])
})

test('the SVG file is sized at 1:48, and says so', () => {
  const { svg, width, height } = floorPlanSvg(floor, BARE)
  expect(svg).toContain(`width="${width}in" height="${height}in"`)
  expect(width).toBeGreaterThan(120 / 48)
})

test('an open Room is drawn as an unfilled line, never with two fills', () => {
  const open: Floor = { id: 'g', name: 'Ground', rooms: [{ ...room('k', 'Kitchen', 0, 0), closure: 'open' }] }
  const s = svg(open)
  expect(s).toContain('<polyline class="room" fill="none"')
  expect(s).not.toMatch(/fill="[^"]*"[^>]* fill=/)
})

test('a Wall label shows its number, its length, both or neither', () => {
  const show = (wallNumber: boolean, wallLength: boolean) => ({ ...ALL_SHOWN, wallNumber, wallLength })
  expect([show(true, true), show(false, true), show(true, false), show(false, false)].map(s => wallText(2, 150, s)))
    .toEqual(['3) 150.0″', '150.0″', '3', ''])
})

test('labels toggled off leave the Floor Plan on screen, and the rest close up under the first', () => {
  const one: Floor = { ...floor, rooms: [{ ...room('k', 'Kitchen', 0, 0), ceilingHeight: 96 }] }
  const body = floorPlanBody(one, [], { ...ALL_SHOWN, name: false, wallNumber: false, wallLength: false })
  const texts = parse(body).filter(e => e.name === 'text')
  expect(texts.map(e => e.attrs.class)).toEqual(['area', 'ceiling'])
  // Sq ft moves up to the Room's centre, where the name was.
  expect(Number(texts[0].attrs.y)).toBe(Number(parse(floorPlanBody(one, [], ALL_SHOWN)).find(e => e.attrs.class === 'name')!.attrs.y))
})

test('the text size scales only the text on the Floor Plan: the Corner dot keeps its size', () => {
  const at = (textSize: number) => parse(floorPlanBody(floor, [], { ...ALL_SHOWN, textSize }))
  const size = (els: ReturnType<typeof at>) => Number(els.find(e => e.attrs.class === 'name')!.attrs['font-size'])
  const dot = (els: ReturnType<typeof at>) => els.find(e => e.name === 'circle')!.attrs.r
  expect(size(at(200))).toBe(size(at(100)) * 2)
  expect(dot(at(200))).toBe(dot(at(100)))
})

test('the SVG download follows the controls: hidden labels are left out, and the text size applies', () => {
  const at = (show: typeof ALL_SHOWN) => parse(floorPlanSvg(floor, show).svg).filter(e => e.name === 'text')
  expect(at({ ...ALL_SHOWN, wallLength: false, wallNumber: false }).map(e => e.attrs.class)).not.toContain('length')
  const size = (show: typeof ALL_SHOWN) => Number(at(show).find(e => e.attrs.class === 'name')!.attrs['font-size'])
  expect(size({ ...ALL_SHOWN, textSize: 200 })).toBe(size(ALL_SHOWN) * 2)
})

test("the Start dot toggle hides each Room's starting Corner", () => {
  const circles = (startCorner: boolean) => parse(floorPlanBody(floor, [], { ...ALL_SHOWN, startCorner })).filter(e => e.name === 'circle')
  expect([circles(true).length, circles(false).length]).toEqual([2, 0])
})

const locked: Floor = { ...floor, rooms: [{ ...room('k', 'Kitchen', 0, 0), placement: { x: 0, y: 0, rotation: 0, locked: true } }, room('d', 'Dining', 0, 64.5)] }

test("on screen, a Locked Room's name has a padlock before it; an unlocked Room's does not", () => {
  const names = parse(floorPlanBody(locked, [], ALL_SHOWN)).filter(e => e.attrs.class === 'name')
  expect(names.map(e => e.text)).toEqual(['🔒 Kitchen', 'Dining'])
})

test('on screen with Room names hidden, a Locked Room still shows its padlock at its centre, at the name size', () => {
  const at = (show: typeof ALL_SHOWN) => parse(floorPlanBody(locked, [], show)).filter(e => e.name === 'text')
  const hidden = at({ ...ALL_SHOWN, name: false })
  const shown = at(ALL_SHOWN).find(e => e.attrs.class === 'name')!
  const lock = hidden.find(e => e.text === '🔒')!
  expect([lock.attrs.x, lock.attrs.y, lock.attrs['font-size']]).toEqual([shown.attrs.x, shown.attrs.y, shown.attrs['font-size']])
  expect(hidden.filter(e => e.text.includes('Dining'))).toEqual([])
})

test('the SVG file never shows a padlock, even for a Locked Room', () => {
  expect(floorPlanSvg(locked, ALL_SHOWN).svg).not.toContain('🔒')
  expect(floorPlanSvg(locked, { ...ALL_SHOWN, name: false }).svg).not.toContain('🔒')
})

test('the SVG download has the colour legend under the plan only when the Legend box is ticked', () => {
  const legend = (on: boolean) => parse(floorPlanSvg(floor, { ...ALL_SHOWN, legend: on }).svg).filter(e => e.name === 'text' && ['Door', 'Window', 'Archway', 'Fireplace', 'Wall'].includes(e.text))
  expect(legend(true).map(e => e.text)).toEqual(['Door', 'Window', 'Archway', 'Fireplace', 'Wall'])
  expect(legend(false)).toEqual([])
  expect(floorPlanSvg(floor, { ...ALL_SHOWN, legend: true }).height).toBeGreaterThan(floorPlanSvg(floor, { ...ALL_SHOWN, legend: false }).height)
})

test('at a large text size, the page widens so the whole legend row fits', () => {
  const viewBox = (textSize: number) => floorPlanSvg(floor, { ...ALL_SHOWN, textSize }).svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number)
  const [x, , w] = viewBox(200)
  const wall = parse(floorPlanSvg(floor, { ...ALL_SHOWN, textSize: 200 }).svg).find(e => e.text === 'Wall')!
  expect(Number(wall.attrs.x) + 4 * Number(wall.attrs['font-size'])).toBeLessThan(x + w)
})
