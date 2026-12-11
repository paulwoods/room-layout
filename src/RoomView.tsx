import { createContext, useContext, useRef, useState, type FormEvent } from 'react'
import { planLabels, type Shown } from './core/labels'
import type { Opening, Room, StubWall } from './core/house'
import type { PlanOpening, RoomOpening } from './core/openings'
import { parseAngle, parseDistance, parseMeasurement } from './core/measurement'
import { CLOSURE_GAP_LIMIT, closings, outline, type Closure, type Wall } from './core/room'
import { stubWallBands, type PlanWall, type StubBand, type WallRow } from './core/walls'
import { OutlineDrawing } from './OutlineDrawing'
import { ShowLabels } from './ShowLabels'
import { WallThicknesses } from './WallThicknesses'

/** Bumped on every undo or redo; keys the uncontrolled inputs so they show the restored Room. */
export const Rewinds = createContext(0)

// Counts focuses, so each visit to a field is its own undo step however many keystrokes it takes.
let focuses = 0
/** Props for a typed-in field: its changes carry an `editing` key that stays the same until it loses focus. */
const oneUndoStep = { onFocus: () => { focuses++ } }
const editing = (field: string) => `${field}:${focuses}`

interface Props {
  room: Room
  onRoomChange: (changes: Partial<Pick<Room, 'ceilingHeight'>>, editing?: string) => void
  onClosure: (closure: Closure) => void
  /** Replace Wall `i` in place; its Wall index, and every later Wall's, cannot move. */
  onSetWall: (i: number, wall: Wall, editing?: string) => void
  onInsertWall: (at: number, wall: Wall) => void
  onDeleteWall: (i: number) => void
  /** This Room's Openings, measured from its side, including those entered from the other side of a Shared Wall. */
  openings: RoomOpening[]
  bands: { walls: PlanWall[]; openings: PlanOpening[] }
  onStubWall: (stub: StubWall, editing?: string) => void
  onDeleteStubWall: (id: string) => void
  onOpening: (opening: Opening, editing?: string) => void
  onDeleteOpening: (id: string) => void
  /** One row per Wall, as the Floor Plan draws them: empty while the Room is open. */
  wallThicknesses: WallRow[]
  onWallThickness: (wall: number, thickness: number) => void
  onAllExternal: (thickness: number) => void
  show: Shown
  onShow: (show: Shown) => void
  back: string
  onBack: () => void
}

export function RoomView({ room, onRoomChange, onClosure, onSetWall, onInsertWall, onDeleteWall, openings, bands, onStubWall, onDeleteStubWall, onOpening, onDeleteOpening, wallThicknesses, onWallThickness, onAllExternal, show, onShow, back, onBack }: Props) {
  const [next, setNext] = useState('')
  const [insertAfter, setInsertAfter] = useState<number | null>(null)
  // Bumped on every insert or delete, so the uncontrolled inputs remount and each shows its own Wall.
  const [rowsKey, setRowsKey] = useState(0)
  const nextInput = useRef<HTMLInputElement>(null)
  const rewinds = useContext(Rewinds)
  const { walls, closure } = room
  const stubs = stubWallBands(room)
  const shape = outline(walls, closure)
  const nextLength = parseMeasurement(next)
  const closable = closings(walls)

  const replace = (i: number, wall: Wall, field?: string) => onSetWall(i, wall, field && editing(field))

  function remove(i: number) {
    onDeleteWall(i)
    setInsertAfter(null)
    setRowsKey(k => k + 1)
  }

  function addWall(event: FormEvent) {
    event.preventDefault()
    if (nextLength === null) return
    const at = insertAfter === null ? walls.length : insertAfter + 1
    onInsertWall(at, { length: nextLength, turn: 'left' })
    setNext('')
    setInsertAfter(null)
    setRowsKey(k => k + 1)
    nextInput.current?.focus()
  }

  // The last Wall's Corner shapes the outline only while the Room is still open.
  const showsCorner = (i: number) => closure === 'open' || i < walls.length - 1

  return (
    <main className="split">
      <div className="head">
        <button className="back" onClick={onBack}>‹ {back}</button>
        <h1>{room.name}</h1>
      </div>
      <div className="drawing">
        <ShowLabels show={show} onChange={onShow} walls={shape.closed} />
        <OutlineDrawing outline={shape} labels={planLabels(room)} openings={openings} bands={bands} stubs={stubs} show={show} />
      </div>
      <fieldset className="forms" disabled={room.placement.locked}>
        {room.placement.locked && <p>🔒 Locked: unlock it on the Floor Plan to change it.</p>}
        <label className="ceiling">
          Ceiling height
          <input
            key={rewinds}
            inputMode="decimal"
            placeholder="inches"
            aria-label="Ceiling height in inches"
            defaultValue={room.ceilingHeight ?? ''}
            {...oneUndoStep}
            onChange={e => {
              const text = e.target.value.trim()
              const ceilingHeight = text === '' ? undefined : parseMeasurement(text)
              e.target.setAttribute('aria-invalid', String(ceilingHeight === null))
              if (ceilingHeight !== null) onRoomChange({ ceilingHeight }, editing('ceiling'))
            }}
          />
        </label>
        <p className="hint">
          Walk the Room with the wall on your right. At each Corner, tap the arrow if it bends the other way, and type its angle if it isn't 90°.
        </p>
        <ol className="walls">
          {walls.map((wall, i) => (
            <li key={`${rowsKey}-${rewinds}-${i}`}>
              <span className="n">{i + 1}</span>
              <input
                className="length"
                inputMode="decimal"
                aria-label={`Wall ${i + 1} length in inches`}
                defaultValue={wall.length}
                {...oneUndoStep}
                onChange={e => {
                  const length = parseMeasurement(e.target.value)
                  e.target.setAttribute('aria-invalid', String(length === null))
                  if (length !== null) replace(i, { ...wall, length }, `length ${i}`)
                }}
              />
              {showsCorner(i) ? (
                <>
                  <input
                    className="angle"
                    inputMode="decimal"
                    placeholder="90°"
                    aria-label={`Corner after Wall ${i + 1}: angle in degrees`}
                    defaultValue={wall.angle ?? ''}
                    {...oneUndoStep}
                    onChange={e => {
                      const text = e.target.value.trim()
                      const angle = text === '' ? undefined : parseAngle(text)
                      e.target.setAttribute('aria-invalid', String(angle === null))
                      if (angle !== null) replace(i, { ...wall, angle }, `angle ${i}`)
                    }}
                  />
                  <button
                    className="turn"
                    aria-label={`Corner after Wall ${i + 1}: turns ${wall.turn}`}
                    onClick={() => replace(i, { ...wall, turn: wall.turn === 'left' ? 'right' : 'left' })}
                  >
                    {wall.turn === 'left' ? '↰' : '↱'}
                  </button>
                </>
              ) : (
                <span className="corner-spacer" />
              )}
              <button aria-label={`Insert a Wall after Wall ${i + 1}`} onClick={() => { setInsertAfter(i); nextInput.current?.focus() }}>＋</button>
              <button aria-label={`Delete Wall ${i + 1}`} onClick={() => remove(i)}>✕</button>
            </li>
          ))}
          {closure === 'calculated' && (
            <li>
              <span className="n">{walls.length + 1}</span>
              <span className="calculated">{shape.walls[walls.length].length.toFixed(1)}″ calculated</span>
            </li>
          )}
        </ol>

        {closure === 'measured' && (
          <p className={shape.closureGap! > CLOSURE_GAP_LIMIT ? 'gap too-big' : 'gap'}>
            Closure Gap {shape.closureGap!.toFixed(1)}″
            {shape.closureGap! > CLOSURE_GAP_LIMIT && ` — over ${CLOSURE_GAP_LIMIT}″, worth re-measuring`}
          </p>
        )}

        {(closure === 'open' || insertAfter !== null) && (
          <form onSubmit={addWall}>
            <input
              ref={nextInput}
              inputMode="decimal"
              enterKeyHint="next"
              value={next}
              onChange={e => setNext(e.target.value)}
              placeholder={insertAfter === null ? `Wall ${walls.length + 1} (inches)` : `New Wall after Wall ${insertAfter + 1}`}
              aria-label={insertAfter === null ? `Wall ${walls.length + 1} length in inches` : `New Wall after Wall ${insertAfter + 1}, in inches`}
              aria-invalid={next !== '' && nextLength === null}
            />
            <button disabled={nextLength === null}>{insertAfter === null ? 'Add Wall' : 'Insert'}</button>
            {insertAfter !== null && <button type="button" onClick={() => { setInsertAfter(null); setNext('') }}>Cancel</button>}
          </form>
        )}

        {closure === 'open' ? (
          <div className="close">
            {closable.includes('calculated') && (
              <button onClick={() => onClosure('calculated')}>Close Room: calculate last Wall</button>
            )}
            {closable.includes('measured') && <button onClick={() => onClosure('measured')}>Close Room: every Wall measured</button>}
          </div>
        ) : (
          <button className="close" onClick={() => onClosure('open')}>Reopen Room</button>
        )}

        {wallThicknesses.length > 0 && (
          <section>
            <h2>Wall thickness</h2>
            <WallThicknesses rows={wallThicknesses} onWall={onWallThickness} onAllExternal={onAllExternal} />
          </section>
        )}

        {shape.walls.length > 0 && (
          <Openings roomId={room.id} wallCount={shape.walls.length} openings={openings} onOpening={onOpening} onDelete={onDeleteOpening} />
        )}

        {shape.walls.length > 0 && (
          <StubWalls wallCount={shape.walls.length} stubWalls={room.stubWalls ?? []} bands={stubs} onStubWall={onStubWall} onDelete={onDeleteStubWall} />
        )}
      </fieldset>
    </main>
  )
}

const KINDS = { door: 'Door', window: 'Window', archway: 'Archway', fireplace: 'Fireplace' }

/** Doors, Windows, Archways and Fireplaces: each placed on a Wall by its distance from the Wall's starting Corner, and its width. */
function Openings({ roomId, wallCount, openings, onOpening, onDelete }: {
  roomId: string
  wallCount: number
  openings: RoomOpening[]
  onOpening: (opening: Opening, editing?: string) => void
  onDelete: (id: string) => void
}) {
  const rewinds = useContext(Rewinds)
  const [kind, setKind] = useState<Opening['kind']>('door')
  const [wall, setWall] = useState(0)
  const [offset, setOffset] = useState('')
  const [width, setWidth] = useState('')
  const newOffset = parseDistance(offset), newWidth = parseMeasurement(width)
  const wallOptions = Array.from({ length: wallCount }, (_, i) => <option key={i} value={i}>Wall {i + 1}</option>)

  function add(event: FormEvent) {
    event.preventDefault()
    if (newOffset === null || newWidth === null) return
    onOpening({ id: crypto.randomUUID(), kind, room: roomId, wall, offset: newOffset, width: newWidth })
    setOffset('')
    setWidth('')
  }

  // A change from this side re-anchors the Opening to this Room's Wall; it is still the one Opening.
  const edit = (o: RoomOpening, changes: Partial<Opening>, field?: string) =>
    onOpening({ ...o, ...changes }, field && editing(field))
  const length = (o: RoomOpening, field: 'offset' | 'width', label: string) => (
    <input
      inputMode="decimal"
      aria-label={`${KINDS[o.kind]} on Wall ${o.wall + 1}: ${label} in inches`}
      defaultValue={o[field]}
      {...oneUndoStep}
      onChange={e => {
        const value = (field === 'offset' ? parseDistance : parseMeasurement)(e.target.value)
        e.target.setAttribute('aria-invalid', String(value === null))
        if (value !== null) edit(o, { [field]: value }, `${o.id} ${field}`)
      }}
    />
  )

  return (
    <section className="openings">
      <h2>Doors, Windows, Archways and Fireplaces</h2>
      <ol className="walls">
        {openings.map(o => (
          <li key={`${o.id}-${rewinds}`}>
            <select aria-label="Door, Window, Archway or Fireplace" value={o.kind} onChange={e => edit(o, { kind: e.target.value as Opening['kind'] })}>
              <option value="door">Door</option>
              <option value="window">Window</option>
              <option value="archway">Archway</option>
              <option value="fireplace">Fireplace</option>
            </select>
            <select aria-label={`${KINDS[o.kind]}'s Wall`} value={o.wall} onChange={e => edit(o, { wall: Number(e.target.value) })}>{wallOptions}</select>
            <button aria-label={`Delete ${KINDS[o.kind]} on Wall ${o.wall + 1}`} onClick={() => onDelete(o.id)}>✕</button>
            <label>from Corner {length(o, 'offset', 'distance from the starting Corner')}</label>
            <label>width {length(o, 'width', 'width')}</label>
            {o.overflows && <p className="gap too-big">Runs past the end of its Wall — worth re-measuring</p>}
          </li>
        ))}
      </ol>
      <form onSubmit={add} className="add-opening">
        <select aria-label="New Opening: Door, Window, Archway or Fireplace" value={kind} onChange={e => setKind(e.target.value as Opening['kind'])}>
          <option value="door">Door</option>
          <option value="window">Window</option>
          <option value="archway">Archway</option>
          <option value="fireplace">Fireplace</option>
        </select>
        <select aria-label="New Opening's Wall" value={wall} onChange={e => setWall(Number(e.target.value))}>{wallOptions}</select>
        <input inputMode="decimal" placeholder="from Corner" aria-label="New Opening: distance from the Wall's starting Corner in inches" value={offset} onChange={e => setOffset(e.target.value)} aria-invalid={offset !== '' && newOffset === null} />
        <input inputMode="decimal" placeholder="width" aria-label="New Opening: width in inches" value={width} onChange={e => setWidth(e.target.value)} aria-invalid={width !== '' && newWidth === null} />
        <button disabled={newOffset === null || newWidth === null}>Add {KINDS[kind]}</button>
      </form>
    </section>
  )
}

/** Stub Walls: each standing square off a Wall, placed by its near face's distance from the Wall's starting Corner, and its length. */
function StubWalls({ wallCount, stubWalls, bands, onStubWall, onDelete }: {
  wallCount: number
  stubWalls: StubWall[]
  bands: StubBand[]
  onStubWall: (stub: StubWall, editing?: string) => void
  onDelete: (id: string) => void
}) {
  const rewinds = useContext(Rewinds)
  const [wall, setWall] = useState(0)
  const [offset, setOffset] = useState('')
  const [length, setLength] = useState('')
  const newOffset = parseDistance(offset), newLength = parseMeasurement(length)
  const wallOptions = Array.from({ length: wallCount }, (_, i) => <option key={i} value={i}>Wall {i + 1}</option>)

  function add(event: FormEvent) {
    event.preventDefault()
    if (newOffset === null || newLength === null) return
    onStubWall({ id: crypto.randomUUID(), wall, offset: newOffset, length: newLength })
    setOffset('')
    setLength('')
  }

  const field = (s: StubWall, key: 'offset' | 'length', label: string) => (
    <input
      inputMode="decimal"
      aria-label={`Stub Wall on Wall ${s.wall + 1}: ${label} in inches`}
      defaultValue={s[key]}
      {...oneUndoStep}
      onChange={e => {
        const value = (key === 'offset' ? parseDistance : parseMeasurement)(e.target.value)
        e.target.setAttribute('aria-invalid', String(value === null))
        if (value !== null) onStubWall({ ...s, [key]: value }, editing(`${s.id} ${key}`))
      }}
    />
  )

  return (
    <section className="openings">
      <h2>Stub Walls</h2>
      <ol className="walls">
        {stubWalls.map(s => (
          <li key={`${s.id}-${rewinds}`}>
            <select aria-label="Stub Wall's Wall" value={s.wall} onChange={e => onStubWall({ ...s, wall: Number(e.target.value) })}>{wallOptions}</select>
            <button aria-label={`Delete Stub Wall on Wall ${s.wall + 1}`} onClick={() => onDelete(s.id)}>✕</button>
            <label>from Corner {field(s, 'offset', 'distance from the starting Corner')}</label>
            <label>length {field(s, 'length', 'length')}</label>
            {bands.find(b => b.id === s.id)?.overflows && <p className="gap too-big">Runs past the end of its Wall — worth re-measuring</p>}
          </li>
        ))}
      </ol>
      <form onSubmit={add} className="add-opening">
        <select aria-label="New Stub Wall's Wall" value={wall} onChange={e => setWall(Number(e.target.value))}>{wallOptions}</select>
        <input inputMode="decimal" placeholder="from Corner" aria-label="New Stub Wall: distance from the Wall's starting Corner in inches" value={offset} onChange={e => setOffset(e.target.value)} aria-invalid={offset !== '' && newOffset === null} />
        <input inputMode="decimal" placeholder="length" aria-label="New Stub Wall: length in inches" value={length} onChange={e => setLength(e.target.value)} aria-invalid={length !== '' && newLength === null} />
        <button disabled={newOffset === null || newLength === null}>Add Stub Wall</button>
      </form>
    </section>
  )
}
