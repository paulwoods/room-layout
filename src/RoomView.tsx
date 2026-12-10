import { createContext, useContext, useRef, useState, type FormEvent } from 'react'
import { planLabels, type Room } from './core/house'
import { parseAngle, parseMeasurement } from './core/measurement'
import { CLOSURE_GAP_LIMIT, outline, type Closure, type Wall } from './core/room'
import { OutlineDrawing } from './OutlineDrawing'

/** Bumped on every undo or redo; keys the uncontrolled inputs so they show the restored Room. */
export const Rewinds = createContext(0)

interface Props {
  room: Room
  onRoomChange: (changes: Partial<Pick<Room, 'walls' | 'closure' | 'ceilingHeight'>>) => void
  back: string
  onBack: () => void
}

export function RoomView({ room, onRoomChange, back, onBack }: Props) {
  const [next, setNext] = useState('')
  const [insertAfter, setInsertAfter] = useState<number | null>(null)
  // Bumped on every insert or delete, so the uncontrolled inputs remount and each shows its own Wall.
  const [rowsKey, setRowsKey] = useState(0)
  const nextInput = useRef<HTMLInputElement>(null)
  const rewinds = useContext(Rewinds)
  const { walls, closure } = room
  const shape = outline(walls, closure)
  const nextLength = parseMeasurement(next)
  const end = shape.corners[shape.corners.length - 1]
  const backAtStart = walls.length > 0 && end.x === 0 && end.y === 0

  const change = (newWalls: Wall[], newClosure: Closure = closure) => onRoomChange({ walls: newWalls, closure: newClosure })
  const replace = (i: number, wall: Wall) => change(walls.map((w, j) => (j === i ? wall : w)))

  function remove(i: number) {
    const left = walls.filter((_, j) => j !== i)
    const stillCloses = (closure === 'calculated' && left.length >= 2) || (closure === 'measured' && left.length >= 3)
    change(left, stillCloses ? closure : 'open')
    setInsertAfter(null)
    setRowsKey(k => k + 1)
  }

  function addWall(event: FormEvent) {
    event.preventDefault()
    if (nextLength === null) return
    const at = insertAfter === null ? walls.length : insertAfter + 1
    change([...walls.slice(0, at), { length: nextLength, turn: 'left' }, ...walls.slice(at)])
    setNext('')
    setInsertAfter(null)
    setRowsKey(k => k + 1)
    nextInput.current?.focus()
  }

  // The last Wall's Corner shapes the outline only while the Room is still open.
  const showsCorner = (i: number) => closure === 'open' || i < walls.length - 1

  return (
    <main>
      <button className="back" onClick={onBack}>‹ {back}</button>
      <h1>{room.name}</h1>
      <OutlineDrawing outline={shape} labels={planLabels(room)} />
      <label className="ceiling">
        Ceiling height
        <input
          key={rewinds}
          inputMode="decimal"
          placeholder="inches"
          aria-label="Ceiling height in inches"
          defaultValue={room.ceilingHeight ?? ''}
          onChange={e => {
            const text = e.target.value.trim()
            const ceilingHeight = text === '' ? undefined : parseMeasurement(text)
            e.target.setAttribute('aria-invalid', String(ceilingHeight === null))
            if (ceilingHeight !== null) onRoomChange({ ceilingHeight })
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
              onChange={e => {
                const length = parseMeasurement(e.target.value)
                e.target.setAttribute('aria-invalid', String(length === null))
                if (length !== null) replace(i, { ...wall, length })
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
                  onChange={e => {
                    const text = e.target.value.trim()
                    const angle = text === '' ? undefined : parseAngle(text)
                    e.target.setAttribute('aria-invalid', String(angle === null))
                    if (angle !== null) replace(i, { ...wall, angle })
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
          {walls.length >= 2 && !backAtStart && (
            <button onClick={() => change(walls, 'calculated')}>Close Room: calculate last Wall</button>
          )}
          {walls.length >= 3 && <button onClick={() => change(walls, 'measured')}>Close Room: every Wall measured</button>}
        </div>
      ) : (
        <button className="close" onClick={() => change(walls, 'open')}>Reopen Room</button>
      )}
    </main>
  )
}
