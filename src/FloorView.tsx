import { useState } from 'react'
import { addRoom, deleteOpening, deleteRoom, moveRoom, putOpening, referenceOutlines, roomOpenings, rotateRoom, setWallThickness, updateRoom, type Floor, type House } from './core/house'
import { floorDxf } from './core/dxf'
import { floorPlanSvg } from './core/planSvg'
import { download } from './download'
import { count } from './format'
import { FloorPlan } from './FloorPlan'
import { AddForm } from './NameForms'
import { RoomView } from './RoomView'

interface Props {
  house: House
  floor: Floor
  onChange: (house: House) => void
  onBack: () => void
}

export function FloorView({ house, floor, onChange, onBack }: Props) {
  const [roomId, setRoomId] = useState<string | null>(null)
  const [referenceId, setReferenceId] = useState('')
  const others = house.floors.filter(f => f.id !== floor.id)
  const reference = referenceOutlines(house, referenceId)

  const room = floor.rooms.find(r => r.id === roomId)
  if (room) {
    return (
      <RoomView
        room={room}
        onRoomChange={changes => onChange(updateRoom(house, room.id, changes))}
        openings={roomOpenings(floor, room.id)}
        onOpening={o => onChange(putOpening(house, o))}
        onDeleteOpening={id => onChange(deleteOpening(house, id))}
        back={floor.name}
        onBack={() => setRoomId(null)}
      />
    )
  }

  return (
    <main>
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
      {(floor.rooms.length > 0 || reference.length > 0) && (
        <FloorPlan
          floor={floor}
          reference={reference}
          onMove={(id, x, y) => onChange(moveRoom(house, id, x, y))}
          onRotate={id => onChange(rotateRoom(house, id))}
          onWallThickness={(id, wall, thickness) => onChange(setWallThickness(house, id, wall, thickness))}
        />
      )}
      <ul className="list">
        {floor.rooms.map(r => (
          <li key={r.id} className="floor">
            <button className="row" onClick={() => setRoomId(r.id)}>
              {r.name} <small>({count(r.walls.length, 'Wall')})</small>
            </button>
            <button aria-label={`Delete ${r.name}`} onClick={() => onChange(deleteRoom(house, r.id))}>✕</button>
          </li>
        ))}
      </ul>
      <AddForm placeholder="Room name" button="Add Room" onAdd={name => onChange(addRoom(house, floor.id, name))} />
      <div className="export">
        Export
        <button onClick={() => download(floorDxf(floor), `${house.name} ${floor.name}.dxf`, 'application/dxf')}>DXF</button>
        <button onClick={() => download(floorPlanSvg(floor), `${house.name} ${floor.name}.svg`, 'image/svg+xml')}>SVG</button>
        <button onClick={() => printPdf(`${house.name} ${floor.name}`, floorPlanSvg(floor))}>PDF</button>
      </div>
    </main>
  )
}

/**
 * PDF through the browser's own print dialog ("Save as PDF" on Android and desktop, Share › Save to Files on iOS):
 * the exported SVG alone on the page, fitted to it, and the page title as the file name. No PDF library needed.
 */
function printPdf(name: string, svg: string) {
  const page = document.createElement('div')
  page.className = 'print-page'
  const [, w, h] = /width="([\d.]+)in" height="([\d.]+)in"/.exec(svg)!.map(Number)
  page.innerHTML = `<style>@page { size: ${w > h ? 'landscape' : 'portrait'}; margin: 1cm }</style>` + svg.replace(/^<\?xml[^>]*>/, '')
  const title = document.title
  document.title = name
  document.body.append(page)
  addEventListener('afterprint', () => { page.remove(); document.title = title }, { once: true })
  print()
}
