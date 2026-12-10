/** "1 Floor", "2 Floors": a count with its noun, pluralised. */
export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`
