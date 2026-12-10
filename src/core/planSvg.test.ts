import { expect, test } from 'vitest'
import type { Floor, Room } from './house'
import { floorPlanSvg } from './planSvg'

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

test('the Floor Plan SVG draws each Room outline in plan inches, with plan y pointing up', () => {
  const outlines = parse(floorPlanSvg(floor)).filter(e => e.name === 'polygon' && e.attrs.class === 'room')
  expect(outlines.map(e => e.attrs.points)).toEqual([
    '0,0 120,0 120,-60 0,-60',
    '0,-64.5 120,-64.5 120,-124.5 0,-124.5',
  ])
})

test('the Floor Plan SVG labels each Room with its name at its centre', () => {
  const labels = parse(floorPlanSvg(floor)).filter(e => e.name === 'text')
  expect(labels.map(e => [e.text, e.attrs.x, e.attrs.y])).toEqual([
    ['Kitchen', '60', '-30'],
    ['Dining &amp; Sitting', '60', '-94.5'],
  ])
})

test('the Floor Plan SVG labels each Opening with its width', () => {
  const withDoor: Floor = { ...floor, openings: [{ id: 'o', kind: 'door', room: 'k', wall: 0, offset: 10, width: 30 }] }
  const labels = parse(floorPlanSvg(withDoor)).filter(e => e.name === 'text').map(e => e.text)
  expect(labels).toEqual(['30.0″', 'Kitchen', 'Dining &amp; Sitting'])
})

test('an open Room is drawn as an unfilled line, never with two fills', () => {
  const open: Floor = { id: 'g', name: 'Ground', rooms: [{ ...room('k', 'Kitchen', 0, 0), closure: 'open' }] }
  const svg = floorPlanSvg(open)
  expect(svg).toContain('<polyline class="room" fill="none"')
  expect(svg).not.toMatch(/fill="[^"]*"[^>]* fill=/)
})
