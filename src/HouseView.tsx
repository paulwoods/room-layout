import { useState, type FormEvent } from 'react'
import { addRoom, setWalls, type House } from './core/house'
import { RoomView } from './RoomView'

interface Props {
  house: House
  onChange: (house: House) => void
  onBack: () => void
}

export function HouseView({ house, onChange, onBack }: Props) {
  const [roomId, setRoomId] = useState<string | null>(null)
  const [name, setName] = useState('')
  // ponytail: one Floor until #4 adds Floor management.
  const floor = house.floors[0]

  const room = floor.rooms.find(r => r.id === roomId)
  if (room) {
    return <RoomView room={room} onWallsChange={walls => onChange(setWalls(house, room.id, walls))} onBack={() => setRoomId(null)} />
  }

  function add(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    onChange(addRoom(house, floor.id, name.trim()))
    setName('')
  }

  return (
    <main>
      <button className="back" onClick={onBack}>‹ Houses</button>
      <h1>{house.name}</h1>
      <h2>{floor.name}</h2>
      <ul className="list">
        {floor.rooms.map(r => (
          <li key={r.id}>
            <button className="row" onClick={() => setRoomId(r.id)}>
              {r.name} <small>({r.walls.length} {r.walls.length === 1 ? 'Wall' : 'Walls'})</small>
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={add}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Room name" aria-label="Room name" required />
        <button>Add Room</button>
      </form>
    </main>
  )
}
