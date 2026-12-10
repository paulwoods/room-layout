import { useState } from 'react'
import { addRoom, deleteRoom, moveRoom, rotateRoom, updateRoom, type Floor, type House } from './core/house'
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

  const room = floor.rooms.find(r => r.id === roomId)
  if (room) {
    return <RoomView room={room} onRoomChange={changes => onChange(updateRoom(house, room.id, changes))} back={floor.name} onBack={() => setRoomId(null)} />
  }

  return (
    <main>
      <button className="back" onClick={onBack}>‹ {house.name}</button>
      <h1>{floor.name}</h1>
      {floor.rooms.length > 0 && (
        <FloorPlan
          floor={floor}
          onMove={(id, x, y) => onChange(moveRoom(house, id, x, y))}
          onRotate={id => onChange(rotateRoom(house, id))}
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
    </main>
  )
}
