// The Floor Plan drawing as SVG markup: drawn once here, shown on screen by FloorPlan.tsx and exported as a file.
import { planOutline, toPlan, type Floor, type Opening } from './house'
import { floorWalls, stubWallBands } from './walls'
import { floorOpenings } from './openings'
import { centreLines, planLabels, upright, wallText, type Shown } from './labels'
import { inches } from './measurement'
import { bounds, type Outline, type Point } from './room'

/** Door, Window, Archway and Fireplace colours, for the Floor Plan and the Room outline alike. */
export const OPENING_COLOURS: Record<Opening['kind'], { fill: string; stroke: string }> = {
  door: { fill: '#fbd38d', stroke: '#b7791f' },
  window: { fill: '#bee3f8', stroke: '#2b6cb0' },
  // White, a gap in the wall; the grey edge keeps it visible on a white page and as an open Room's stroke.
  archway: { fill: '#ffffff', stroke: '#a0aec0' },
  fireplace: { fill: '#fed7d7', stroke: '#c53030' },
}

/** The colour of every wall on the Floor Plan. */
export const WALL_COLOUR = '#a0aec0'

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const r = (n: number) => Math.round(n * 10) / 10 || 0
/** Plan y points up; SVG y points down, so y is negated. */
const pts = (ps: Point[]) => ps.map(p => `${p.x},${-p.y || 0}`).join(' ')
const shape = (o: Outline, attrs: string) => `<${o.closed ? 'polygon' : 'polyline'} ${attrs} points="${pts(o.corners)}"/>`
/** Text at a plan point, turned by an upright plan angle, with a white halo so it reads over the walls. */
const label = (cls: string, text: string, at: Point, size: number, angle?: number) =>
  `<text class="${cls}" ${angle !== undefined ? `transform="translate(${at.x} ${-at.y || 0}) rotate(${-angle || 0})"` : `x="${at.x}" y="${-at.y || 0}"`} font-size="${r(size)}" fill="#1a202c" stroke="#fff" stroke-width="${r(size / 5)}" paint-order="stroke">${escape(text)}</text>`

/** Everything the Floor Plan draws, in plan inches, plus the box around it. */
function draw(floor: Floor, reference: Outline[], show: Shown, onScreen: boolean, selected?: string) {
  const walls = floorWalls(floor), openings = floorOpenings(floor), outlines = floor.rooms.map(planOutline)
  const b = bounds([...walls.flatMap(w => w.band), ...outlines.flatMap(o => o.corners), ...reference.flatMap(o => o.corners), { x: 0, y: 0 }])
  const box = { x: b.minX, y: -b.maxY, w: b.maxX - b.minX, h: b.maxY - b.minY }
  // Text scales with the Floor, so it reads the same on any size of House.
  const font = Math.round(Math.max(box.w, box.h, 120) / 3) / 10
  // Only the text follows the text size; the Corner dot and reference dashes keep to `font`.
  const text = (font * show.textSize) / 100
  const body = [
    reference.length ? `<g class="reference" fill="#888" fill-opacity=".12" stroke="#888" stroke-dasharray="${font / 2} ${font / 4}">${reference.map(o => shape(o, '')).join('')}</g>` : '',
    ...walls.map(w => `<polygon class="wall" fill="${WALL_COLOUR}" points="${pts(w.band)}"/>`),
    ...floor.rooms.map((room, i) => {
      const o = outlines[i], labels = planLabels(room), at = toPlan(room, labels.at)
      const below = (lines: number) => ({ x: at.x, y: r(at.y - lines * text * 1.1) })
      // On screen only, a Locked Room's name has a padlock before it, or the padlock alone in its place when names are hidden.
      const lock = onScreen && room.placement.locked
      const lines = lock ? centreLines({ ...labels, name: show.name ? `🔒 ${labels.name}` : '🔒' }, { ...show, name: true }) : centreLines(labels, show)
      return [
        `<g data-room="${escape(room.id)}"${room.id === selected ? ' class="selected"' : ''}>`,
        shape(o, `class="room" fill="${o.closed ? '#e8eef6' : 'none'}" fill-opacity=".85" stroke="#1f3a5f"`),
        // Stub Walls over the Room's fill, in wall grey, each with its length when Wall lengths show.
        ...stubWallBands(room).map(s => `<polygon class="wall stub" fill="${WALL_COLOUR}" points="${pts(s.band.map(p => toPlan(room, p)))}"/>`
          + (show.wallLength ? label('length', inches(s.length), toPlan(room, s.at), text * 0.8, upright(s.angle + room.placement.rotation)) : '')),
        show.startCorner && o.corners[0] ? `<circle cx="${o.corners[0].x}" cy="${-o.corners[0].y || 0}" r="${font / 4}" fill="#c0392b"/>` : '',
        // Placed as in the DXF: the first line at the Room's centre, the rest below it; the name, when shown, is the first.
        ...lines.map(([kind, line], i) => label(kind, line, i ? below(i) : at, kind === 'name' ? text : text * 0.8)),
        ...labels.walls.map((w, i) => {
          const words = wallText(i, w.length, show)
          if (!words) return ''
          // Just inside the Room, off the wall band: stepped from the Wall's midpoint towards the Room's centre.
          // ponytail: the centre can sit outside a strongly concave Room, putting a label outside; fine until it bites.
          const p = toPlan(room, w.at), angle = upright(w.angle + room.placement.rotation), rad = (angle * Math.PI) / 180
          const n = { x: -Math.sin(rad), y: Math.cos(rad) }, step = (Math.sign(n.x * (at.x - p.x) + n.y * (at.y - p.y)) || 1) * text * 0.6
          return label('length', words, { x: r(p.x + n.x * step), y: r(p.y + n.y * step) }, text * 0.8, angle)
        }),
        '</g>',
      ].join('')
    }),
    // Openings last, so their widths sit over the Room fills.
    ...openings.map(o => [
      `<g class="opening ${o.kind}" fill="${OPENING_COLOURS[o.kind].fill}" stroke="${OPENING_COLOURS[o.kind].stroke}">`,
      `<polygon points="${pts(o.band)}"/>`,
      show.openingLength ? label('width', inches(o.width), o.at, text * 0.8, o.angle) : '',
      '</g>',
    ].join('')),
  ]
  return { box, font, body: body.join('\n') }
}

const LEGEND: [string, { fill: string; stroke: string }][] = [
  ['Door', OPENING_COLOURS.door], ['Window', OPENING_COLOURS.window], ['Archway', OPENING_COLOURS.archway],
  ['Fireplace', OPENING_COLOURS.fireplace], ['Wall', { fill: WALL_COLOUR, stroke: WALL_COLOUR }],
]

/** The legend's swatches in a row from (x, y), the row's top-left, each a small band and its name, at the text size; and the row's width. */
function legendRow(x: number, y: number, size: number) {
  let at = x
  const svg = `<g class="legend" text-anchor="start">` + LEGEND.map(([name, { fill, stroke }]) => {
    const swatch = `<rect x="${r(at)}" y="${r(y)}" width="${r(size * 1.2)}" height="${r(size * 0.8)}" fill="${fill}" stroke="${stroke}" stroke-width="${r(size / 12)}"/>`
    const label = `<text x="${r(at + size * 1.5)}" y="${r(y + size * 0.4)}" font-size="${r(size * 0.8)}" fill="#1a202c">${name}</text>`
    // ponytail: the name's width is guessed from its letters; measure the text if a font runs much wider.
    at += size * (2.5 + name.length * 0.5)
    return swatch + label
  }).join('') + '</g>'
  return { svg, width: at - x }
}

/** The Floor Plan as it appears on screen, for FloorPlan.tsx to place with its pan-and-zoom transform. */
export const floorPlanBody = (floor: Floor, reference: Outline[], show: Shown, selected?: string) => draw(floor, reference, show, true, selected).body

/**
 * The Floor Plan as a standalone SVG file, at 1:48 (¼″ to the foot) so it opens in a browser or Inkscape and prints readably,
 * with its printed width and height in inches. Styles are attributes, not CSS, so every viewer draws it the same.
 * It shows the labels, at the text size, that the Floor Plan on screen does.
 */
export function floorPlanSvg(floor: Floor, show: Shown): { svg: string; width: number; height: number } {
  const { box, font, body } = draw(floor, [], show, false)
  // The margin grows with larger text, so labels near the edge stay on the page.
  const pad = font * 3 * Math.max(1, show.textSize / 100)
  const text = (font * show.textSize) / 100
  // The colour legend, when shown: one row of swatches under the plan, with its own row of page below.
  const legend = show.legend ? legendRow(box.x, box.y + box.h + pad, text) : { svg: '', width: 0 }
  // The page is wide enough for the legend's row as well as the plan.
  const x = box.x - pad, y = box.y - pad, w = Math.max(box.w, legend.width) + pad * 2, h = box.h + pad * 2 + (show.legend ? text * 2 : 0)
  const width = Math.round(w / 48 * 100) / 100, height = Math.round(h / 48 * 100) / 100
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}in" height="${height}in" viewBox="${x} ${y} ${w} ${h}" font-family="sans-serif" text-anchor="middle" dominant-baseline="central" stroke-width="${font / 8}">
<title>${escape(floor.name)} Floor Plan</title>
${body}
${legend.svg}
</svg>
`
  return { svg, width, height }
}
