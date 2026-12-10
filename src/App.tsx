import { useEffect, useState } from 'react'
import { createHouse, type House } from './core/house'
import { parseSaveFile } from './core/saveFile'
import { deleteHouse, loadHouses, saveHouse } from './storage'
import { HouseView } from './HouseView'
import { AddForm } from './NameForms'
import { count } from './format'

export function App() {
  const [houses, setHouses] = useState<House[]>([])
  const [houseId, setHouseId] = useState<string | null>(null)

  useEffect(() => { loadHouses().then(setHouses) }, [])

  async function updateHouse(house: House) {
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
    setHouseId(null)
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

  const house = houses.find(h => h.id === houseId)
  if (house) {
    return <HouseView house={house} onChange={updateHouse} onDelete={() => removeHouse(house.id)} onBack={() => setHouseId(null)} />
  }

  return (
    <main>
      <h1>Houses</h1>
      <ul className="list">
        {houses.map(h => (
          <li key={h.id}>
            <button className="row" onClick={() => setHouseId(h.id)}>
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
