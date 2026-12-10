import { useRef, useState, type FormEvent } from 'react'
import type { Room } from './core/house'
import { parseMeasurement } from './core/measurement'
import { outline, type Wall } from './core/room'
import { OutlineDrawing } from './OutlineDrawing'

interface Props {
  room: Room
  onWallsChange: (walls: Wall[]) => void
  back: string
  onBack: () => void
}

export function RoomView({ room, onWallsChange, back, onBack }: Props) {
  const [next, setNext] = useState('')
  const nextInput = useRef<HTMLInputElement>(null)
  const { walls } = room
  const shape = outline(walls)
  const nextLength = parseMeasurement(next)
  const end = shape.corners[shape.corners.length - 1]
  const backAtStart = end.x === 0 && end.y === 0

  const replace = (i: number, wall: Wall) => onWallsChange(walls.map((w, j) => (j === i ? wall : w)))

  function addWall(event: FormEvent) {
    event.preventDefault()
    if (nextLength === null) return
    onWallsChange([...walls, { length: nextLength, turn: 'left' }])
    setNext('')
    nextInput.current?.focus()
  }

  return (
    <main>
      <button className="back" onClick={onBack}>‹ {back}</button>
      <h1>{room.name}</h1>
      <OutlineDrawing outline={shape} />
      <p className="hint">Walk the Room with the wall on your right. At each Corner, tap the turn if it bends the other way.</p>
      <ol className="walls">
        {walls.map((wall, i) =>
          wall.length === null ? (
            <li key={i}>
              <span className="n">{i + 1}</span>
              <span className="calculated">{shape.walls[i].length.toFixed(1)}″ calculated</span>
              <button onClick={() => onWallsChange(walls.slice(0, -1))}>Reopen</button>
            </li>
          ) : (
            <li key={i}>
              <span className="n">{i + 1}</span>
              <input
                inputMode="decimal"
                aria-label={`Wall ${i + 1} length in inches`}
                defaultValue={wall.length}
                onChange={e => {
                  const length = parseMeasurement(e.target.value)
                  e.target.setAttribute('aria-invalid', String(length === null))
                  if (length !== null) replace(i, { ...wall, length })
                }}
              />
              {walls[i + 1]?.length !== null ? <button
                className="turn"
                aria-label={`Corner after Wall ${i + 1}: turn ${wall.turn}`}
                onClick={() => replace(i, { ...wall, turn: wall.turn === 'left' ? 'right' : 'left' })}
              >
                {wall.turn === 'left' ? '↰ left' : '↱ right'}
              </button> : <span className="turn" />}
            </li>
          ),
        )}
      </ol>
      {!shape.closed && (
        <form onSubmit={addWall}>
          <input
            ref={nextInput}
            inputMode="decimal"
            enterKeyHint="next"
            value={next}
            onChange={e => setNext(e.target.value)}
            placeholder={`Wall ${walls.length + 1} (inches)`}
            aria-label={`Wall ${walls.length + 1} length in inches`}
            aria-invalid={next !== '' && nextLength === null}
          />
          <button disabled={nextLength === null}>Add Wall</button>
        </form>
      )}
      {!shape.closed && walls.length >= 2 && !backAtStart && (
        <button className="close" onClick={() => onWallsChange([...walls, { length: null, turn: 'left' }])}>
          Close Room: calculate last Wall
        </button>
      )}
    </main>
  )
}
