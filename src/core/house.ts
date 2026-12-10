// The Floor Plan core: pure domain logic, no React or browser APIs.

export interface Floor {
  id: string
  name: string
}

export interface House {
  id: string
  name: string
  floors: Floor[]
}

export function createHouse(name: string): House {
  return {
    id: crypto.randomUUID(),
    name,
    floors: [{ id: crypto.randomUUID(), name: 'Ground' }],
  }
}
