import { useEffect, useState, useSyncExternalStore } from 'react'
import { createHouse, type House } from './core/house'
import { record, redo, startHistory, undo, type History } from './core/history'
import { parseSaveFile } from './core/saveFile'
import { parentRoute, parseRoute, placeTitle, resolve, routePath, type Route } from './core/route'
import { deleteHouse, loadHouses, onSaveTrouble, saveHouse, saveTrouble } from './storage'
import { HouseView } from './HouseView'
import { Rewinds } from './RoomView'
import { AddForm } from './NameForms'
import { count } from './format'
import { Icon } from './Icon'

export function App() {
  const [houses, setHouses] = useState<House[]>([])
  const [loaded, setLoaded] = useState(false)
  // Set when the Houses could not be fetched from the server.
  const [unreachable, setUnreachable] = useState(false)
  const trouble = useSyncExternalStore(onSaveTrouble, saveTrouble)
  const [route, setRoute] = useState(() => parseRoute(location.pathname))
  // Set when the URL the app was opened at leads nowhere; any navigation clears it.
  const [lost, setLost] = useState(false)
  // The open House, with its undo history for this visit.
  const [history, setHistory] = useState<History | null>(null)
  // Counts undos and redos, so inputs that keep their own text remount to show the restored values.
  const [rewinds, setRewinds] = useState(0)

  useEffect(() => {
    loadHouses().then(hs => {
      setHouses(hs)
      setLost(!!resolve(hs, route).missing)
      setLoaded(true)
    }, () => setUnreachable(true))
    const onPop = () => { setRoute(parseRoute(location.pathname)); setLost(false) }
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])

  const place = resolve(houses, route)

  // The undo history belongs to one visit to a House: it starts afresh whenever a different House is opened.
  if (loaded && place.house?.id !== history?.present.id) setHistory(place.house ? startHistory(place.house) : null)

  useEffect(() => {
    if (!loaded) return
    document.title = lost ? 'Not found · Room Layout' : placeTitle(place)
    // Mid-visit, something removed (by an undo, or Forward to a deleted Room) drops back to its parent.
    if (!lost && location.pathname !== routePath(place.route)) go(place.route, 'replace')
  })

  /** 'down' marks the entry, so going up from it can be the browser's own Back. */
  function go(to: Route, how: 'down' | 'push' | 'replace') {
    window.history[how === 'replace' ? 'replaceState' : 'pushState'](how === 'down' ? { down: true } : null, '', routePath(to))
    setRoute(to)
    setLost(false)
  }

  function up() {
    if (window.history.state?.down) window.history.back()
    else go(parentRoute(place.route), 'push')
  }

  function updateHouse(house: House, editing?: string) {
    setHistory(h => h && record(h, house, editing))
    setHouses(hs => hs.map(h => (h.id === house.id ? house : h)))
    saveHouse(house)
  }

  function step(to: (h: History) => History) {
    const next = to(history!)
    if (next === history) return
    const house = next.present
    setHistory(next)
    setRewinds(n => n + 1)
    setHouses(hs => hs.map(h => (h.id === house.id ? house : h)))
    saveHouse(house)
  }

  function addHouse(name: string) {
    const house = createHouse(name)
    saveHouse(house)
    setHouses(hs => [...hs, house])
  }

  function removeHouse(id: string) {
    deleteHouse(id)
    setHouses(hs => hs.filter(h => h.id !== id))
    go({}, 'replace')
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
    saveHouse(house)
    setHouses(hs => [...hs, house])
  }

  if (unreachable) {
    return (
      <main>
        <h1>Can’t reach the server</h1>
        <p>Your Houses are kept on the server, and it could not be reached.</p>
        <button className="primary" onClick={() => location.reload()}>Try again</button>
      </main>
    )
  }

  if (!loaded) return null

  const banner = trouble && (
    <p className="save-trouble" role="alert">
      {trouble.message} {trouble.reload && <button onClick={() => location.reload()}>Reload</button>}
    </p>
  )

  if (lost) {
    const back = place.floor?.name ?? place.house?.name ?? 'Houses'
    return (
      <main>
        <button className="back" onClick={() => go(place.route, 'replace')}>‹ {back}</button>
        <h1>Not found</h1>
        <p>This {place.missing} doesn’t exist.</p>
      </main>
    )
  }

  const house = history?.present
  if (house) {
    return (
      <Rewinds.Provider value={rewinds}>
        {banner}
        <div className="undo">
          <button aria-label="Undo" disabled={!history.past.length} onClick={() => step(undo)}><Icon name="undo" /></button>
          <button aria-label="Redo" disabled={!history.future.length} onClick={() => step(redo)}><Icon name="redo" /></button>
        </div>
        <HouseView house={house} onChange={updateHouse} onDelete={() => removeHouse(house.id)}
          floorId={place.route.floor} roomId={place.route.room} onOpen={to => go({ house: house.id, ...to }, 'down')} onBack={up} />
      </Rewinds.Provider>
    )
  }

  return (
    <main>
      {banner}
      <h1>Houses</h1>
      <ul className="list">
        {houses.map(h => (
          <li key={h.id}>
            <button className="row" onClick={() => go({ house: h.id }, 'down')}>
              <span>{h.name}</span> <small>{count(h.floors.length, 'Floor')}</small>
            </button>
          </li>
        ))}
      </ul>
      <AddForm placeholder="House name" button="Add House" onAdd={addHouse} />
      <label className="file">
        Import save-file
        <input type="file" accept=".json,application/json" onChange={e => importHouse(e.currentTarget)} />
      </label>
    </main>
  )
}
