// The Floor Plan drawing as SVG markup: drawn once here, shown on screen by FloorPlan.tsx and exported as a file.
import { floorOpenings, floorWalls, planOutline, type Floor } from './house'
import type { Outline, Point } from './room'

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** Plan y points up; SVG y points down, so y is negated. */
const pts = (ps: Point[]) => ps.map(p => `${p.x},${-p.y || 0}`).join(' ')
const shape = (o: Outline, attrs: string) => `<${o.closed ? 'polygon' : 'polyline'} ${attrs} points="${pts(o.corners)}"/>`

/** Everything the Floor Plan draws, in plan inches, plus the box around it. */
function draw(floor: Floor, reference: Outline[], selected?: string) {
  const walls = floorWalls(floor), openings = floorOpenings(floor), outlines = floor.rooms.map(planOutline)
  const all = [...walls.flatMap(w => w.band), ...outlines.flatMap(o => o.corners), ...reference.flatMap(o => o.corners), { x: 0, y: 0 }]
  const xs = all.map(p => p.x), ys = all.map(p => -p.y)
  const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
  // Text scales with the Floor, so it reads the same on any size of House.
  const font = Math.round(Math.max(box.w, box.h, 120) / 3) / 10
  const body = [
    reference.length ? `<g class="reference" fill="#888" fill-opacity=".12" stroke="#888" stroke-dasharray="${font / 2} ${font / 4}">${reference.map(o => shape(o, '')).join('')}</g>` : '',
    ...walls.map(w => `<polygon class="wall ${w.kind}" fill="${w.kind === 'external' ? '#4a5568' : '#a0aec0'}" points="${pts(w.band)}"/>`),
    ...openings.map(o => [
      `<g class="opening ${o.kind}" fill="${o.kind === 'door' ? '#fbd38d' : '#bee3f8'}" stroke="${o.kind === 'door' ? '#b7791f' : '#2b6cb0'}">`,
      `<polygon points="${pts(o.band)}"/>`,
      `<text transform="translate(${o.at.x} ${-o.at.y || 0}) rotate(${-o.angle || 0})" font-size="${Math.round(font * 8) / 10}" fill="#1a202c" stroke="#fff" stroke-width="${font / 5}" paint-order="stroke">${o.width.toFixed(1)}″</text>`,
      '</g>',
    ].join('')),
    ...floor.rooms.map((room, i) => {
      const o = outlines[i]
      const c = o.corners.reduce((s, p) => ({ x: s.x + p.x / o.corners.length, y: s.y + p.y / o.corners.length }), { x: 0, y: 0 })
      return [
        `<g data-room="${escape(room.id)}"${room.id === selected ? ' class="selected"' : ''}>`,
        shape(o, `class="room" fill="${o.closed ? '#e8eef6' : 'none'}" fill-opacity=".85" stroke="#1f3a5f"`),
        o.corners[0] ? `<circle cx="${o.corners[0].x}" cy="${-o.corners[0].y || 0}" r="${font / 4}" fill="#c0392b"/>` : '',
        `<text x="${Math.round(c.x * 10) / 10}" y="${-Math.round(c.y * 10) / 10 || 0}" font-size="${font}">${escape(room.name)}</text>`,
        '</g>',
      ].join('')
    }),
  ]
  return { box, font, body: body.join('\n') }
}

/** The Floor Plan as it appears on screen, for FloorPlan.tsx to place with its pan-and-zoom transform. */
export const floorPlanBody = (floor: Floor, reference: Outline[], selected?: string) => draw(floor, reference, selected).body

/**
 * The Floor Plan as a standalone SVG file, at 1:48 (¼″ to the foot) so it opens in a browser or Inkscape and prints readably.
 * Styles are attributes, not CSS, so every viewer draws it the same.
 */
export function floorPlanSvg(floor: Floor): string {
  const { box, font, body } = draw(floor, [])
  const pad = font * 3
  const x = box.x - pad, y = box.y - pad, w = box.w + pad * 2, h = box.h + pad * 2
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${(w / 48).toFixed(2)}in" height="${(h / 48).toFixed(2)}in" viewBox="${x} ${y} ${w} ${h}" font-family="sans-serif" text-anchor="middle" dominant-baseline="central" stroke-width="${font / 8}">
<title>${escape(floor.name)} Floor Plan</title>
${body}
</svg>
`
}
