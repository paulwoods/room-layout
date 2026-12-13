// Fill: make a new Room in a gap between Rooms on a Floor Plan, from the Walls around it.
import { changeFloor, planOutline, type Floor, type House, type Room } from './house'
import { round, type Point } from './room'
import { faces, WALL } from './walls'

/** The Room a Fill would make, in plan inches: its south-west Corner and its size; and the Rooms whose Walls back its sides. */
export interface Gap { x: number; y: number; width: number; depth: number; neighbours: string[] }

const DIRECTIONS = [
  { name: 'east', d: { x: 1, y: 0 } },
  { name: 'north', d: { x: 0, y: 1 } },
  { name: 'west', d: { x: -1, y: 0 } },
  { name: 'south', d: { x: 0, y: -1 } },
]
const EPS = 0.05

/** The gap around a point on the Floor Plan, a Shared Wall inside the nearest facing Wall in each direction; or why it can't be filled. */
export function gapAt(floor: Floor, at: Point): Gap | { error: string } {
  const all = floor.rooms.flatMap(r => faces(r).map(f => ({ ...f, room: r.id })))
  // For each direction: the facing Walls (outward normal pointing back at the point), how far along the direction each stands, and its span across it.
  const found = DIRECTIONS.map(({ name, d }) => {
    const across = { x: -d.y, y: d.x }
    const walls = all
      .filter(f => f.n.x * d.x + f.n.y * d.y < -0.999)
      .map(f => {
        const ends = [f.a, f.b].map(p => p.x * across.x + p.y * across.y).sort((p, q) => p - q)
        return { room: f.room, distance: (f.a.x - at.x) * d.x + (f.a.y - at.y) * d.y, from: ends[0], to: ends[1] }
      })
    const here = at.x * across.x + at.y * across.y
    const nearest = walls.filter(w => w.distance > 0 && w.from <= here && here <= w.to).sort((p, q) => p.distance - q.distance)[0]
    return { name, d, across, walls, nearest }
  })
  const open = found.find(f => !f.nearest)
  if (open) return { error: `Open to the ${open.name}: no Wall to fill against.` }
  const [e, n, w, s] = found.map(f => f.nearest!.distance)
  const neighbours = new Set<string>()
  const gap = { x: round(at.x - w + WALL), y: round(at.y - s + WALL), width: round(e + w - 2 * WALL), depth: round(n + s - 2 * WALL) }
  if (gap.width <= 0 || gap.depth <= 0) return { error: 'The gap is too narrow for a Room between its Shared Walls.' }

  // Every side must be backed along its whole length by facing Walls in line with the nearest one.
  for (const f of found) {
    const line = f.nearest!.distance
    const side = f.d.x ? [gap.y, gap.y + gap.depth] : [gap.x, gap.x + gap.width]
    // Spans across, in the direction's own `across` sense: west and south run the other way.
    const [lo, hi] = f.across.x + f.across.y > 0 ? side : [-side[1], -side[0]]
    const spans = f.walls.filter(w => Math.abs(w.distance - line) < EPS).sort((p, q) => p.from - q.from)
    let covered = lo
    for (const sp of spans) {
      if (sp.from <= covered + EPS && sp.to > lo + EPS && sp.from < hi - EPS) neighbours.add(sp.room)
      if (sp.from <= covered + EPS) covered = Math.max(covered, sp.to)
    }
    if (covered < hi - EPS) return { error: `Open to the ${f.name}: the Walls there don't cover the whole side.` }
  }

  // ponytail: catches a Room poking into the gap by a Corner, not one crossing it edge to edge without a Corner inside; test edge crossings if that bites.
  const inside = (p: Point) => p.x > gap.x + EPS && p.x < gap.x + gap.width - EPS && p.y > gap.y + EPS && p.y < gap.y + gap.depth - EPS
  if (floor.rooms.some(r => planOutline(r).corners.some(inside))) return { error: 'Another Room stands in the gap.' }
  return { ...gap, neighbours: [...neighbours] }
}

/** Fill the gap as a new Room named `name`: closed, every Wall measured, starting at its south-west Corner; with its neighbours' Ceiling height when they all share one. */
export function fillGap(house: House, floorId: string, gap: Gap, name: string): { house: House; roomId: string } {
  const floor = house.floors.find(f => f.id === floorId)!
  const heights = new Set(gap.neighbours.map(id => floor.rooms.find(r => r.id === id)?.ceilingHeight))
  const [ceilingHeight] = heights
  const room: Room = {
    ...(heights.size === 1 && ceilingHeight !== undefined && { ceilingHeight }),
    id: crypto.randomUUID(),
    name,
    walls: [gap.width, gap.depth, gap.width, gap.depth].map(length => ({ length, turn: 'left' as const })),
    closure: 'measured',
    placement: { x: gap.x, y: gap.y, rotation: 0 },
  }
  return { roomId: room.id, house: changeFloor(house, floorId, f => ({ ...f, rooms: [...f.rooms, room] })) }
}
