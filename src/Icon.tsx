/** One drawn icon set, in hairline strokes like the drawings. Decorative: the button around it carries the label. */
const PATHS = {
  edit: 'M4 16h3l8.5-8.5-3-3L4 13z',
  close: 'M5 5l10 10M15 5L5 15',
  up: 'M10 16V4M5 9l5-5 5 5',
  down: 'M10 4v12M5 11l5 5 5-5',
  plus: 'M10 4v12M4 10h12',
  undo: 'M7 3L3 7l4 4M3 7h9a4.5 4.5 0 0 1 0 9H8',
  redo: 'M13 3l4 4-4 4M17 7H8a4.5 4.5 0 0 0 0 9h4',
  lock: 'M4.5 9h11v8h-11zM7 9V6.5a3 3 0 0 1 6 0V9',
  unlock: 'M4.5 9h11v8h-11zM7 9V6.5a3 3 0 0 1 5.8-1.1',
  left: 'M14 17V8H5M8 5L5 8l3 3',
  right: 'M6 17V8h9M12 5l3 3-3 3',
  rotate: 'M4.5 7.5A6 6 0 1 1 4 11M4.5 3v4.5H9',
}

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square">
      <path d={PATHS[name]} />
    </svg>
  )
}
