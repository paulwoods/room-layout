import { useState } from 'react'
import { addFloor, deleteFloor, moveFloor, renameFloor, type Floor, type House } from './core/house'
import { toSaveFile } from './core/saveFile'
import { count } from './format'
import { FloorView } from './FloorView'
import { AddForm, RenameForm } from './NameForms'

interface Props {
  house: House
  onChange: (house: House) => void
  onDelete: () => void
  onBack: () => void
}

export function HouseView({ house, onChange, onDelete, onBack }: Props) {
  const [floorId, setFloorId] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)

  const floor = house.floors.find(f => f.id === floorId)
  if (floor) return <FloorView house={house} floor={floor} onChange={onChange} onBack={() => setFloorId(null)} />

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
          <button aria-label="Rename House" onClick={() => setRenaming(house.id)}>✎</button>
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
                <button className="row" onClick={() => setFloorId(f.id)}>
                  {f.name} <small>({count(f.rooms.length, 'Room')})</small>
                </button>
                <button aria-label={`Move ${f.name} up`} disabled={i === 0} onClick={() => onChange(moveFloor(house, f.id, -1))}>↑</button>
                <button aria-label={`Move ${f.name} down`} disabled={i === house.floors.length - 1} onClick={() => onChange(moveFloor(house, f.id, 1))}>↓</button>
                <button aria-label={`Rename ${f.name}`} onClick={() => setRenaming(f.id)}>✎</button>
                <button aria-label={`Delete ${f.name}`} disabled={house.floors.length === 1} onClick={() => confirmDeleteFloor(f)}>✕</button>
              </>
            )}
          </li>
        ))}
      </ul>
      <AddForm placeholder="Floor name" button="Add Floor" onAdd={name => onChange(addFloor(house, name))} />
      <button className="wide" onClick={() => exportHouse(house)}>Export save-file</button>
      <button className="danger" onClick={() => confirm(`Delete House "${house.name}" and everything in it?`) && onDelete()}>
        Delete House
      </button>
    </main>
  )
}

/** Download the House as a save-file, for moving it to another device or keeping a backup. */
const exportHouse = (house: House) => download(`${house.name}.room-layout.json`, toSaveFile(house), 'application/json')

/** Save a file to the device through the browser's download. */
export function download(name: string, text: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000) // revoking at once cancels the download in some browsers
}
