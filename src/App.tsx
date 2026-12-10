import { useEffect, useState } from 'react'
import { createHouse, type House } from './core/house'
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
    </main>
  )
}
