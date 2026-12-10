import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { floorOpenings, floorWalls, planOutline, type Floor, type Room } from './core/house'
import { parseMeasurement } from './core/measurement'
import type { Outline } from './core/room'

interface Props {
  floor: Floor
  /** Another Floor's Room outlines, drawn faintly underneath and never editable. */
  reference: Outline[]
  onMove: (roomId: string, x: number, y: number) => void
  onRotate: (roomId: string) => void
  onWallThickness: (roomId: string, wall: number, thickness: number) => void
}

/** Screen pixels from plan inches: screen = t + plan * k, with plan y flipped (plan y points up). */
interface View { tx: number; ty: number; k: number }
type Gesture = { kind: 'pan' } | { kind: 'room'; id: string; start: { x: number; y: number } } | { kind: 'pinch' }

const moved = (room: Room, dx: number, dy: number): Room => ({ ...room, placement: { ...room.placement, x: room.placement.x + dx, y: room.placement.y + dy } })

/** The Floor Plan: drag Rooms, drag the background to pan, pinch or wheel to zoom. */
export function FloorPlan({ floor, reference, onMove, onRotate, onWallThickness }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const [view, setView] = useState<View>({ tx: 0, ty: 0, k: 1 })
  const [selected, setSelected] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<Gesture | null>(null)

  // Fit every Room (and the origin) on screen when the Floor Plan opens.
  useLayoutEffect(() => {
    const rect = svg.current!.getBoundingClientRect()
    const corners = floor.rooms.flatMap(r => planOutline(r).corners).concat(reference.flatMap(o => o.corners), { x: 0, y: 0 })
    const xs = corners.map(c => c.x), ys = corners.map(c => c.y)
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
    const k = Math.min(rect.width / Math.max(maxX - minX, 120), rect.height / Math.max(maxY - minY, 120)) * 0.8
    setView({ k, tx: rect.width / 2 - ((minX + maxX) / 2) * k, ty: rect.height / 2 + ((minY + maxY) / 2) * k })
  }, [])

  const zoomAt = (p: { x: number; y: number }, f: number) =>
    setView(v => ({ k: v.k * f, tx: p.x - (p.x - v.tx) * f, ty: p.y - (p.y - v.ty) * f }))

  // React's wheel listener is passive, so attach one that can stop the page scrolling.
  useEffect(() => {
    const el = svg.current!
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      // Trackpad pinch arrives as a wheel with ctrlKey and small deltas.
      zoomAt({ x: e.clientX - rect.left, y: e.clientY - rect.top }, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const local = (e: PointerEvent) => {
    const rect = svg.current!.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  function down(e: PointerEvent<SVGSVGElement>) {
    svg.current!.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, local(e))
    if (pointers.current.size === 2) {
      gesture.current = { kind: 'pinch' }
      setDrag(null)
      return
    }
    const id = (e.target as Element).closest('[data-room]')?.getAttribute('data-room')
    if (id) setSelected(id)
    gesture.current = id ? { kind: 'room', id, start: local(e) } : { kind: 'pan' }
  }

  function move(e: PointerEvent<SVGSVGElement>) {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const p = local(e)
    const g = gesture.current
    if (g?.kind === 'pinch') {
      const other = [...pointers.current].find(([id]) => id !== e.pointerId)![1]
      const mid0 = { x: (prev.x + other.x) / 2, y: (prev.y + other.y) / 2 }
      const mid1 = { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 }
      const f = Math.hypot(p.x - other.x, p.y - other.y) / (Math.hypot(prev.x - other.x, prev.y - other.y) || 1)
      setView(v => ({ k: v.k * f, tx: mid1.x - (mid1.x - (v.tx + mid1.x - mid0.x)) * f, ty: mid1.y - (mid1.y - (v.ty + mid1.y - mid0.y)) * f }))
    } else if (g?.kind === 'pan') {
      setView(v => ({ ...v, tx: v.tx + p.x - prev.x, ty: v.ty + p.y - prev.y }))
    } else if (g?.kind === 'room') {
      setDrag({ id: g.id, dx: (p.x - g.start.x) / view.k, dy: -(p.y - g.start.y) / view.k })
    }
    pointers.current.set(e.pointerId, p)
  }

  function up(e: PointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId)
    if (gesture.current?.kind === 'room' && drag) {
      const room = floor.rooms.find(r => r.id === drag.id)!
      onMove(room.id, room.placement.x + drag.dx, room.placement.y + drag.dy)
    }
    setDrag(null)
    // Lifting one finger of a pinch carries on as a pan with the other.
    gesture.current = pointers.current.size ? { kind: 'pan' } : null
  }

  const screen = (x: number, y: number) => ({ x: view.tx + x * view.k, y: view.ty - y * view.k })
  const selectedRoom = floor.rooms.find(r => r.id === selected)
  const shown = drag ? { ...floor, rooms: floor.rooms.map(r => (r.id === drag.id ? moved(r, drag.dx, drag.dy) : r)) } : floor
  const walls = floorWalls(shown)

  return (
    <>
      <svg ref={svg} className={reference.length ? 'plan has-reference' : 'plan'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label={`${floor.name} Floor Plan`}>
        <g className="reference">
          {reference.map((shape, i) => {
            const d = shape.corners.map(c => screen(c.x, c.y)).map(p => `${p.x},${p.y}`).join(' ')
            return shape.closed ? <polygon key={i} points={d} /> : <polyline key={i} points={d} />
          })}
        </g>
        {walls.map(w => (
          <polygon key={`${w.room}-${w.wall}`} className={`wall ${w.kind}`} points={w.band.map(p => { const q = screen(p.x, p.y); return `${q.x},${q.y}` }).join(' ')} />
        ))}
        {floorOpenings(shown).map(o => {
          const at = screen(o.at.x, o.at.y)
          return (
            <g key={o.id} className={`opening ${o.kind}`}>
              <polygon points={o.band.map(p => { const q = screen(p.x, p.y); return `${q.x},${q.y}` }).join(' ')} />
              <text transform={`translate(${at.x} ${at.y}) rotate(${-o.angle})`}>{o.width.toFixed(1)}″</text>
            </g>
          )
        })}
        {shown.rooms.map(room => {
          const shape = planOutline(room)
          const points = shape.corners.map(c => screen(c.x, c.y))
          const d = points.map(p => `${p.x},${p.y}`).join(' ')
          const label = { x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length }
          return (
            <g key={room.id} data-room={room.id} className={room.id === selected ? 'selected' : undefined}>
              {shape.closed ? <polygon points={d} /> : <polyline points={d} />}
              <circle cx={points[0].x} cy={points[0].y} r={4} />
              <text x={label.x} y={label.y}>{room.name}</text>
            </g>
          )
        })}
      </svg>
      {selectedRoom && (
        <>
          <button className="rotate" onClick={() => onRotate(selectedRoom.id)}>⟲ Rotate {selectedRoom.name} 90°</button>
          <ol className="walls">
            {walls.filter(w => w.room === selectedRoom.id).map(w => (
              <li key={`${selectedRoom.id}-${w.wall}-${w.kind}-${w.thickness}`}>
                <span className="n">{w.wall + 1}</span>
                <span className="kind">{w.kind === 'shared' ? 'Shared Wall' : 'External Wall'}</span>
                <input
                  className="thickness"
                  inputMode="decimal"
                  aria-label={`Wall ${w.wall + 1} ${w.kind === 'shared' ? 'Shared' : 'External'} Wall thickness in inches`}
                  defaultValue={w.thickness}
                  onBlur={e => {
                    const thickness = parseMeasurement(e.target.value)
                    e.target.setAttribute('aria-invalid', String(thickness === null))
                    if (thickness !== null && thickness !== w.thickness) onWallThickness(selectedRoom.id, w.wall, thickness)
                  }}
                />
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  )
}
