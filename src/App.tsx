import { useEffect, useState } from 'react'
import { createHouse, type House } from './core/house'
import { record, redo, startHistory, undo, type History } from './core/history'
import { parseSaveFile } from './core/saveFile'
import { deleteHouse, loadHouses, saveHouse } from './storage'
import { HouseView } from './HouseView'
import { Rewinds } from './RoomView'
import { AddForm } from './NameForms'
import { count } from './format'

export function App() {
  const [houses, setHouses] = useState<House[]>([])
  // The open House, with its undo history for this visit.
  const [history, setHistory] = useState<History | null>(null)
  // Counts undos and redos, so inputs that keep their own text remount to show the restored values.
  const [rewinds, setRewinds] = useState(0)

  useEffect(() => { loadHouses().then(setHouses) }, [])

  async function updateHouse(house: House, editing?: string) {
    setHistory(h => h && record(h, house, editing))
    setHouses(hs => hs.map(h => (h.id === house.id ? house : h)))
    await saveHouse(house)
  }

  async function step(to: (h: History) => History) {
    const next = to(history!)
    if (next === history) return
    const house = next.present
    setHistory(next)
    setRewinds(n => n + 1)
    setHouses(hs => hs.map(h => (h.id === house.id ? house : h)))
    await saveHouse(house)
  }

  async function addHouse(name: string) {
    const house = createHouse(name)
    await saveHouse(house)
    setHouses(hs => [...hs, house])
  }

  async function removeHouse(id: string) {
    await deleteHouse(id)
    setHouses(hs => hs.filter(h => h.id !== id))
    setHistory(null)
  }

  async function importHouse(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = '' // so choosing the same file again still fires
    if (!file) return
    let house: House
    try {
      house = parseSaveFile(await file.text())
    } catch (error) {
      alert(`Nothing was imported. ${(error as Error).message}`)
      return
    }
    if (houses.some(h => h.name === house.name)
      && !confirm(`You already have a House named "${house.name}". Import this one as a separate House? Your existing House is not changed.`)) return
    // Never overwrite: an imported House whose id is already here gets a new one.
    if (houses.some(h => h.id === house.id)) house = { ...house, id: crypto.randomUUID() }
    await saveHouse(house)
    setHouses(hs => [...hs, house])
  }

  const house = history?.present
  if (house) {
    return (
      <Rewinds.Provider value={rewinds}>
        <div className="undo">
          <button aria-label="Undo" disabled={!history.past.length} onClick={() => step(undo)}>↶</button>
          <button aria-label="Redo" disabled={!history.future.length} onClick={() => step(redo)}>↷</button>
        </div>
        <HouseView house={house} onChange={updateHouse} onDelete={() => removeHouse(house.id)} onBack={() => setHistory(null)} />
      </Rewinds.Provider>
    )
  }

  return (
    <main>
      <h1>Houses</h1>
      <ul className="list">
        {houses.map(h => (
          <li key={h.id}>
            <button className="row" onClick={() => setHistory(startHistory(h))}>
              {h.name} <small>({count(h.floors.length, 'Floor')})</small>
            </button>
          </li>
        ))}
      </ul>
      <AddForm placeholder="House name" button="Add House" onAdd={addHouse} />
      <label className="wide file">
        Import save-file
        <input type="file" accept=".json,application/json" onChange={e => importHouse(e.currentTarget)} />
      </label>
    </main>
  )
}
