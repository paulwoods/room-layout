import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { planOutline, type Floor, type Room } from './core/house'
import { floorPlanBody } from './core/planSvg'
import type { Shown } from './core/labels'
import { bounds, type Outline, type Point } from './core/room'
import type { Gap } from './core/fill'
import { WALL_COLOUR } from './core/planSvg'
import { Icon } from './Icon'

interface Props {
  floor: Floor
  /** Another Floor's Room outlines, drawn faintly underneath and never editable. */
  reference: Outline[]
  show: Shown
  selected: string | null
  onSelect: (roomId: string | null) => void
  onMove: (roomId: string, x: number, y: number) => void
  onOpen: (roomId: string) => void
  /** A tap on the background, at its plan point; null when the background is dragged instead. */
  onTap: (at: Point | null) => void
  /** A Fill's Room, drawn dashed before it is made. */
  preview: Gap | null
}

/** Screen pixels from plan inches: screen = t + plan * k, with plan y flipped (plan y points up). */
interface View { tx: number; ty: number; k: number }
/** A pan from the background keeps where it began: one that never moves is a click there, which clears the selection. */
type Gesture = { kind: 'pan'; start?: Point } | { kind: 'room'; id: string; start: Point } | { kind: 'pinch' }

const moved = (room: Room, dx: number, dy: number): Room => ({ ...room, placement: { ...room.placement, x: room.placement.x + dx, y: room.placement.y + dy } })

/** The Floor Plan: drag Rooms, click the background to clear the selection, double-click a Room to open it, drag the background to pan, pinch or wheel to zoom. */
export function FloorPlan({ floor, reference, show, selected, onSelect, onMove, onOpen, onTap, preview }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const [view, setView] = useState<View>({ tx: 0, ty: 0, k: 1 })
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)
  // The plan's extent when it opened, in inches; the scale that fits it in a box is how resizes are measured.
  const extent = useRef({ w: 120, h: 120 })
  const fitScale = (box: { width: number; height: number }) => Math.min(box.width / extent.current.w, box.height / extent.current.h)

  // Fit every Room (and the origin) on screen when the Floor Plan opens.
  useLayoutEffect(() => {
    const rect = svg.current!.getBoundingClientRect()
    const corners = floor.rooms.flatMap(r => planOutline(r).corners).concat(reference.flatMap(o => o.corners), { x: 0, y: 0 })
    const { minX, maxX, minY, maxY } = bounds(corners)
    extent.current = { w: Math.max(maxX - minX, 120), h: Math.max(maxY - minY, 120) }
    const k = fitScale(rect) * 0.8
    setView({ k, tx: rect.width / 2 - ((minX + maxX) / 2) * k, ty: rect.height / 2 + ((minY + maxY) / 2) * k })
  }, [])

  // When the window resizes, scale the drawing with it, keeping the same middle in the middle.
  // Scaled by the change in the fitting scale, so a resize and its reverse cancel: a plain min of the width and
  // height ratios shrank the plan a little on every narrow-then-wide round trip as the box changed shape.
  useEffect(() => {
    const el = svg.current!
    let size = el.getBoundingClientRect()
    const observer = new ResizeObserver(() => {
      const next = el.getBoundingClientRect()
      if (size.width && size.height && next.width && next.height) {
        const f = fitScale(next) / fitScale(size)
        const { width: w0, height: h0 } = size
        setView(v => ({ k: v.k * f, tx: next.width / 2 - (w0 / 2 - v.tx) * f, ty: next.height / 2 - (h0 / 2 - v.ty) * f }))
      }
      size = next
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const zoomAt = (p: Point, f: number) =>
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
    if (id) onSelect(id)
    // A locked Room is selected but not dragged: the drag pans instead.
    const locked = floor.rooms.find(r => r.id === id)?.placement.locked
    gesture.current = id && !locked ? { kind: 'room', id, start: local(e) } : { kind: 'pan', ...(!id && { start: local(e) }) }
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
    const g = gesture.current, p = local(e)
    if (g?.kind === 'pan' && g.start) {
      if (Math.hypot(p.x - g.start.x, p.y - g.start.y) < 4) {
        onSelect(null)
        onTap({ x: (p.x - view.tx) / view.k, y: (view.ty - p.y) / view.k })
      } else onTap(null)
    }
    pointers.current.delete(e.pointerId)
    if (gesture.current?.kind === 'room' && drag) {
      const room = floor.rooms.find(r => r.id === drag.id)!
      onMove(room.id, room.placement.x + drag.dx, room.placement.y + drag.dy)
    }
    setDrag(null)
    // Lifting one finger of a pinch carries on as a pan with the other.
    gesture.current = pointers.current.size ? { kind: 'pan' } : null
  }

  const shown = drag ? { ...floor, rooms: floor.rooms.map(r => (r.id === drag.id ? moved(r, drag.dx, drag.dy) : r)) } : floor

  return (
    <svg ref={svg} className={reference.length ? 'plan has-reference' : 'plan'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={e => {
      // Pointer capture retargets the click to the <svg>, so find the Room under the pointer.
      const id = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-room]')?.getAttribute('data-room')
      if (id) onOpen(id)
    }} role="img" aria-label={`${floor.name} Floor Plan`} fontFamily="sans-serif" textAnchor="middle" dominantBaseline="central">
        {/* The same drawing as the SVG export, in plan inches; this transform is the pan and zoom. */}
        <g transform={`translate(${view.tx} ${view.ty}) scale(${view.k})`} dangerouslySetInnerHTML={{ __html: floorPlanBody(shown, reference, show, selected ?? undefined) }} />
        {preview && (
          <rect className="fill-preview" x={view.tx + preview.x * view.k} y={view.ty - (preview.y + preview.depth) * view.k} width={preview.width * view.k} height={preview.depth * view.k}
            fill={WALL_COLOUR} fillOpacity={0.3} stroke="#c0392b" strokeWidth={2} strokeDasharray="6 4" pointerEvents="none" />
        )}
    </svg>
  )
}

/** The Room selected on the Floor Plan: rotate or lock it. */
export function SelectedRoom({ floor, roomId, onRotate, onLock }: {
  floor: Floor
  roomId: string | null
  onRotate: (roomId: string) => void
  onLock: (roomId: string, locked: boolean) => void
}) {
  const selectedRoom = floor.rooms.find(r => r.id === roomId)
  if (!selectedRoom) return null
  const locked = !!selectedRoom.placement.locked
  return (
    <>
      <button className="rotate" disabled={locked} onClick={() => onRotate(selectedRoom.id)}><Icon name="rotate" />Rotate {selectedRoom.name} 90°</button>
      <button className="rotate" onClick={() => onLock(selectedRoom.id, !locked)}>{locked ? <><Icon name="unlock" />Unlock {selectedRoom.name}</> : <><Icon name="lock" />Lock {selectedRoom.name}</>}</button>
    </>
  )
}
