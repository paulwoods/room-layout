import { useState } from 'react'
import { addRoom, deleteRoom, lockRoom, referenceOutlines, rotateRoom, updateRoom, type Floor, type House } from './core/house'
import { deleteStubWall, deleteWall, insertWall, moveRoom, putStubWall, setClosure, setWall } from './core/walls'
import { deleteOpening, putOpening, roomBands, roomOpenings } from './core/openings'
import { floorDxf } from './core/dxf'
import { floorPlanSvg } from './core/planSvg'
import { download, downloadPng } from './download'
import { count } from './format'
import { FloorPlan, SelectedRoom } from './FloorPlan'
import { AddForm, RenameForm } from './NameForms'
import { RoomView } from './RoomView'
import { splitRoom } from './core/split'
import { fillGap, gapAt } from './core/fill'
import type { Point } from './core/room'
import { ShowLabels, useShown } from './ShowLabels'
import { Icon } from './Icon'

interface Props {
  house: House
  floor: Floor
  /** `editing` names the field being typed into, so a run of keystrokes is one undo step. */
  onChange: (house: House, editing?: string) => void
  roomId?: string
  onOpenRoom: (roomId: string) => void
  onBack: () => void
}

export function FloorView({ house, floor, onChange, roomId, onOpenRoom, onBack }: Props) {
  const [referenceId, setReferenceId] = useState('')
  const [renaming, setRenaming] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  // The spot last tapped on the Floor Plan; its gap, worked out afresh as the Floor changes, is a Room to Fill it with, or why it can't be.
  const [tapped, setTapped] = useState<Point | null>(null)
  const fill = tapped && gapAt(floor, tapped)
  // Held here, not in RoomView, so the Room screen's toggles carry back to the Floor Plan.
  const [show, setShow] = useShown()
  const others = house.floors.filter(f => f.id !== floor.id)
  const reference = referenceOutlines(house, referenceId)

  const room = floor.rooms.find(r => r.id === roomId)
  if (room) {
    return (
      <RoomView
        room={room}
        onRoomChange={(changes, editing) => onChange(updateRoom(house, room.id, changes), editing)}
        onClosure={closure => onChange(setClosure(house, room.id, closure))}
        onLock={locked => onChange(lockRoom(house, room.id, locked))}
        onSplit={(wall, offset, name) => {
          const out = splitRoom(house, room.id, wall, offset, name)
          if ('error' in out) return out.error
          onChange(out.house)
          return null
        }}
        onSetWall={(i, wall, editing) => onChange(setWall(house, room.id, i, wall), editing)}
        onInsertWall={(at, wall) => onChange(insertWall(house, room.id, at, wall))}
        onDeleteWall={i => onChange(deleteWall(house, room.id, i))}
        openings={roomOpenings(floor, room.id)}
        bands={roomBands(floor, room.id)}
        onStubWall={(stub, editing) => onChange(putStubWall(house, room.id, stub), editing)}
        onDeleteStubWall={id => onChange(deleteStubWall(house, room.id, id))}
        onOpening={(o, editing) => onChange(putOpening(house, o), editing)}
        onDeleteOpening={id => onChange(deleteOpening(house, id))}
        show={show}
        onShow={setShow}
        back={floor.name}
        onBack={onBack}
      />
    )
  }

  return (
    <main className="split">
      <div className="head">
        <button className="back" onClick={onBack}>‹ {house.name}</button>
        <h1>{floor.name}</h1>
        {others.length > 0 && (
          <label className="reference-floor">
            Reference Floor
            <select value={referenceId} onChange={e => setReferenceId(e.target.value)}>
              <option value="">None</option>
              {others.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="drawing">
        <ShowLabels show={show} onChange={setShow} walls />
        <FloorPlan floor={floor} reference={reference} show={show} selected={selected}
          onSelect={id => { setSelected(id); if (id) setTapped(null) }}
          onMove={(id, x, y) => onChange(moveRoom(house, id, x, y))} onOpen={onOpenRoom}
          onTap={setTapped} preview={fill && !('error' in fill) ? fill : null} />
      </div>
      <div className="forms">
        <SelectedRoom
          floor={floor}
          roomId={selected}
          onRotate={id => onChange(rotateRoom(house, id))}
          onLock={(id, locked) => onChange(lockRoom(house, id, locked))}
        />
        {fill && ('error' in fill
          ? <p className="hint">{fill.error}</p>
          : (
            <div className="fill">
              <p className="hint">Fill the gap with a {fill.width.toFixed(1)}″ × {fill.depth.toFixed(1)}″ Room:</p>
              <AddForm placeholder="New Room's name" button="Create Room" onAdd={name => {
                const out = fillGap(house, floor.id, fill, name)
                onChange(out.house)
                setTapped(null)
                setSelected(out.roomId)
              }} />
            </div>
          ))}
        <ul className="list">
          {floor.rooms.map(r => (
            <li key={r.id} className="floor">
              {renaming === r.id ? (
                <RenameForm name={r.name} label={`New name for ${r.name}`} onRename={name => onChange(updateRoom(house, r.id, { name }))} onDone={() => setRenaming(null)} />
              ) : (
                <>
                  <button className="row" onClick={() => onOpenRoom(r.id)}>
                    <span>{r.placement.locked && <Icon name="lock" />}{r.name}</span> <small>{count(r.walls.length, 'Wall')}</small>
                  </button>
                  <button aria-label={`Rename ${r.name}`} disabled={r.placement.locked} onClick={() => setRenaming(r.id)}><Icon name="edit" /></button>
                  <button aria-label={`Delete ${r.name}`} disabled={r.placement.locked} onClick={() => onChange(deleteRoom(house, r.id))}><Icon name="close" /></button>
                </>
              )}
            </li>
          ))}
        </ul>
        <AddForm placeholder="Room name" button="Add Room" onAdd={name => onChange(addRoom(house, floor.id, name))} />
        <div className="export">
          Export
          <button onClick={() => download(floorDxf(floor), `${house.name} ${floor.name}.dxf`, 'application/dxf')}>DXF</button>
          <button onClick={() => download(floorPlanSvg(floor, show).svg, `${house.name} ${floor.name}.svg`, 'image/svg+xml')}>SVG</button>
          <button onClick={() => printPdf(`${house.name} ${floor.name}`, floorPlanSvg(floor, show))}>PDF</button>
          <button onClick={() => downloadPng(floorPlanSvg(floor, show), `${house.name} ${floor.name}.png`)}>PNG</button>
        </div>
      </div>
    </main>
  )
}

/**
 * PDF through the browser's own print dialog ("Save as PDF" on Android and desktop, Share › Save to Files on iOS):
 * the exported SVG alone on the page, fitted to it, and the page title as the file name. No PDF library needed.
 */
function printPdf(name: string, { svg, width, height }: ReturnType<typeof floorPlanSvg>) {
  const page = document.createElement('div')
  page.className = 'print-page'
  page.innerHTML = `<style>@page { size: ${width > height ? 'landscape' : 'portrait'}; margin: 1cm }</style>` + svg.replace(/^<\?xml[^>]*>/, '')
  const title = document.title
  document.title = name
  document.body.append(page)
  addEventListener('afterprint', () => { page.remove(); document.title = title }, { once: true })
  print()
}
