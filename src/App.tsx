import { useEffect, useState, type FormEvent } from 'react'
import { createHouse, type House } from './core/house'
import { loadHouses, saveHouse } from './storage'
import { HouseView } from './HouseView'

export function App() {
  const [houses, setHouses] = useState<House[]>([])
  const [houseId, setHouseId] = useState<string | null>(null)
  const [name, setName] = useState('')

  useEffect(() => { loadHouses().then(setHouses) }, [])

  async function update(house: House) {
    setHouses(hs => hs.map(h => (h.id === house.id ? house : h)))
    await saveHouse(house)
  }

  async function addHouse(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    const house = createHouse(name.trim())
    await saveHouse(house)
    setHouses(hs => [...hs, house])
    setName('')
  }

  const house = houses.find(h => h.id === houseId)
  if (house) return <HouseView house={house} onChange={update} onBack={() => setHouseId(null)} />

  return (
    <main>
      <h1>Houses</h1>
      <ul className="list">
        {houses.map(h => (
          <li key={h.id}>
            <button className="row" onClick={() => setHouseId(h.id)}>
              {h.name} <small>({h.floors.length} {h.floors.length === 1 ? 'Floor' : 'Floors'})</small>
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={addHouse}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="House name" aria-label="House name" required />
        <button>Add House</button>
      </form>
    </main>
  )
}
