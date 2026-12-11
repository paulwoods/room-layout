// DXF export: a Floor Plan as hand-written ASCII DXF (R12), in inches, at the House's shared origin.
import { planOutline, toPlan, type Floor } from './house'
import { floorWalls, stubWallBands } from './walls'
import { floorOpenings } from './openings'
import { planLabels, upright } from './labels'
import { inches as display } from './measurement'
import type { Point } from './room'

const LAYERS = ['ROOMS', 'EXTERNAL-WALLS', 'SHARED-WALLS', 'DOORS', 'WINDOWS', 'ROOM-NAMES', 'WALL-LENGTHS', 'AREAS', 'CEILING-HEIGHTS', 'OPENING-WIDTHS', 'ARCHWAYS', 'FIREPLACES', 'STUB-WALLS']

const inches = (n: number) => display(n, '"')

function polyline(layer: string, points: Point[], closed: boolean) {
  return [
    0, 'POLYLINE', 8, layer, 66, 1, 10, 0, 20, 0, 30, 0, 70, closed ? 1 : 0,
    ...points.flatMap(p => [0, 'VERTEX', 8, layer, 10, p.x, 20, p.y, 30, 0]),
    0, 'SEQEND', 8, layer,
  ]
}

// ponytail: names go out as typed; non-ASCII may show garbled in R12 readers. Add $DWGCODEPAGE or \U+ escapes if that bites.
function text(layer: string, value: string, at: Point, height: number, angle = 0) {
  return [0, 'TEXT', 8, layer, 10, at.x, 20, at.y, 30, 0, 40, height, 1, value.replace(/\s+/g, ' '), 50, angle, 72, 1, 11, at.x, 21, at.y, 31, 0, 73, 2]
}

/** The Floor as DXF text: one closed polyline per Room, wall band and Opening, and a TEXT per label, each kind on its own layer. */
export function floorDxf(floor: Floor): string {
  // floorWalls lists a Shared Wall once from each Room; keep the first, matched by its corners.
  const seen = new Set<string>()
  const walls = floorWalls(floor).filter(w => {
    const key = w.band.map(p => `${p.x},${p.y}`).sort().join(' ')
    return !seen.has(key) && !!seen.add(key)
  })
  const entities = [
    ...floor.rooms.flatMap(room => {
      const shape = planOutline(room)
      const labels = planLabels(room)
      const at = toPlan(room, labels.at)
      const below = (lines: number) => ({ x: at.x, y: at.y - lines * 8 })
      return [
        ...polyline('ROOMS', shape.corners, shape.closed),
        ...text('ROOM-NAMES', room.name, at, 6),
        ...(labels.area === null ? [] : text('AREAS', `${labels.area.toFixed(1)} sq ft`, below(1), 4)),
        ...(labels.ceilingHeight === undefined ? [] : text('CEILING-HEIGHTS', `${inches(labels.ceilingHeight)} ceiling`, below(2), 4)),
        ...labels.walls.flatMap(w => text('WALL-LENGTHS', inches(w.length), toPlan(room, w.at), 4, upright(w.angle + room.placement.rotation))),
        ...stubWallBands(room).flatMap(s => [
          ...polyline('STUB-WALLS', s.band.map(p => toPlan(room, p)), true),
          ...text('WALL-LENGTHS', inches(s.length), toPlan(room, s.at), 4, upright(s.angle + room.placement.rotation)),
        ]),
      ]
    }),
    ...walls.flatMap(w => polyline(w.kind === 'shared' ? 'SHARED-WALLS' : 'EXTERNAL-WALLS', w.band, true)),
    ...floorOpenings(floor).flatMap(o => [
      ...polyline(`${o.kind.toUpperCase()}S`, o.band, true),
      ...text('OPENING-WIDTHS', inches(o.width), o.at, 4, o.angle),
    ]),
  ]
  const groups = [
    0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 1, 0, 'ENDSEC',
    0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, LAYERS.length,
    ...LAYERS.flatMap((name, i) => [0, 'LAYER', 2, name, 70, 0, 62, i + 1, 6, 'CONTINUOUS']),
    0, 'ENDTAB', 0, 'ENDSEC',
    0, 'SECTION', 2, 'ENTITIES', ...entities, 0, 'ENDSEC',
    0, 'EOF',
  ]
  return groups.join('\n') + '\n'
}
