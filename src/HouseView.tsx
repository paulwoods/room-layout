import { useState } from 'react'
import { addFloor, deleteFloor, moveFloor, renameFloor, type Floor, type House } from './core/house'
import { toSaveFile } from './core/saveFile'
import { download } from './download'
import { count } from './format'
import { FloorView } from './FloorView'
import { AddForm, RenameForm } from './NameForms'
import { Icon } from './Icon'

interface Props {
  house: House
  onChange: (house: House, editing?: string) => void
  onDelete: () => void
  /** The open Floor and Room, if any, as the URL gives them. */
  floorId?: string
  roomId?: string
  onOpen: (to: { floor: string, room?: string }) => void
  onBack: () => void
}

export function HouseView({ house, onChange, onDelete, floorId, roomId, onOpen, onBack }: Props) {
  const [renaming, setRenaming] = useState<string | null>(null)

  const floor = house.floors.find(f => f.id === floorId)
  if (floor) return <FloorView house={house} floor={floor} onChange={onChange} roomId={roomId} onOpenRoom={room => onOpen({ floor: floor.id, room })} onBack={onBack} />

  function confirmDeleteFloor(f: Floor) {
    const rooms = f.rooms.length ? ` and its ${count(f.rooms.length, 'Room')}` : ''
    if (confirm(`Delete Floor "${f.name}"${rooms}?`)) onChange(deleteFloor(house, f.id))
  }

  return (
    <main>
      <button className="back" onClick={onBack}>‹ Houses</button>
      {renaming === house.id ? (
        <RenameForm name={house.name} label="New House name" onRename={name => onChange({ ...house, name })} onDone={() => setRenaming(null)} />
      ) : (
        <div className="title">
          <h1>{house.name}</h1>
          <button aria-label="Rename House" onClick={() => setRenaming(house.id)}><Icon name="edit" /></button>
        </div>
      )}
      <h2>Floors</h2>
      <ul className="list">
        {house.floors.map((f, i) => (
          <li key={f.id} className="floor">
            {renaming === f.id ? (
              <RenameForm name={f.name} label={`New name for ${f.name}`} onRename={name => onChange(renameFloor(house, f.id, name))} onDone={() => setRenaming(null)} />
            ) : (
              <>
                <button className="row" onClick={() => onOpen({ floor: f.id })}>
                  <span>{f.name}</span> <small>{count(f.rooms.length, 'Room')}</small>
                </button>
                <button aria-label={`Move ${f.name} up`} disabled={i === 0} onClick={() => onChange(moveFloor(house, f.id, -1))}><Icon name="up" /></button>
                <button aria-label={`Move ${f.name} down`} disabled={i === house.floors.length - 1} onClick={() => onChange(moveFloor(house, f.id, 1))}><Icon name="down" /></button>
                <button aria-label={`Rename ${f.name}`} onClick={() => setRenaming(f.id)}><Icon name="edit" /></button>
                <button aria-label={`Delete ${f.name}`} disabled={house.floors.length === 1} onClick={() => confirmDeleteFloor(f)}><Icon name="close" /></button>
              </>
            )}
          </li>
        ))}
      </ul>
      <AddForm placeholder="Floor name" button="Add Floor" onAdd={name => onChange(addFloor(house, name))} />
      <button className="wide" onClick={() => download(toSaveFile(house), `${house.name}.room-layout.json`, 'application/json')}>Export save-file</button>
      <button className="danger" onClick={() => confirm(`Delete House "${house.name}" and everything in it?`) && onDelete()}>
        Delete House
      </button>
    </main>
  )
}
