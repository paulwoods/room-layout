import { useEffect, useState, type FormEvent } from 'react'
import { createHouse, type House } from './core/house'
import { loadHouses, saveHouse } from './storage'

export function App() {
  const [houses, setHouses] = useState<House[]>([])
  const [name, setName] = useState('')

  useEffect(() => { loadHouses().then(setHouses) }, [])

  async function add(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    const house = createHouse(name.trim())
    await saveHouse(house)
    setHouses(hs => [...hs, house])
    setName('')
  }

  return (
    <main>
      <h1>Houses</h1>
      <ul>
        {houses.map(h => <li key={h.id}>{h.name} <small>({h.floors.length} {h.floors.length === 1 ? 'Floor' : 'Floors'})</small></li>)}
      </ul>
      <form onSubmit={add}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="House name" aria-label="House name" required />
        <button>Add House</button>
      </form>
    </main>
  )
}
