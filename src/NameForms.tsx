import { useState, type FormEvent } from 'react'

/** A one-field form that hands back a trimmed, non-empty name, then clears. */
export function AddForm({ placeholder, button, onAdd }: { placeholder: string; button: string; onAdd: (name: string) => void }) {
  const [name, setName] = useState('')
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    onAdd(name.trim())
    setName('')
  }
  return (
    <form onSubmit={submit}>
      <input value={name} onChange={e => setName(e.target.value)} placeholder={placeholder} aria-label={placeholder} required />
      <button className="primary">{button}</button>
    </form>
  )
}

/** Edit an existing name in place; Cancel or a blank name leaves it unchanged. */
export function RenameForm({ name, label, onRename, onDone }: { name: string; label: string; onRename: (name: string) => void; onDone: () => void }) {
  const [value, setValue] = useState(name)
  function submit(event: FormEvent) {
    event.preventDefault()
    if (value.trim()) onRename(value.trim())
    onDone()
  }
  return (
    <form onSubmit={submit}>
      <input value={value} onChange={e => setValue(e.target.value)} aria-label={label} autoFocus required />
      <button className="primary">Save</button>
      <button type="button" onClick={onDone}>Cancel</button>
    </form>
  )
}
