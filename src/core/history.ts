// Undo and redo for one House: whole immutable snapshots, so any change undoes the same way.
import type { House } from './house'

export interface History {
  past: House[]
  present: House
  future: House[]
  /** The field the last change typed into, so further typing in it stays one undo step; cleared by undo and redo. */
  editing?: string
}

export const startHistory = (house: House): History => ({ past: [], present: house, future: [] })

// ponytail: unbounded past, cheap because snapshots share unchanged Floors and Rooms; cap it if memory ever shows.
/** Record a change. Changes with the same `editing` key in a row (typing into one field) make one undo step. */
export const record = (h: History, house: House, editing?: string): History =>
  editing && editing === h.editing
    ? { ...h, present: house }
    : { past: [...h.past, h.present], present: house, future: [], editing }

export const undo = (h: History): History =>
  h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h

export const redo = (h: History): History =>
  h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h
