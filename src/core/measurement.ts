/**
 * Parse a typed Measurement in decimal inches, rounded half-up to the nearest tenth.
 * Rounds on the decimal digits, not the float: 96.05 * 10 is 960.4999… in binary.
 */
export function parseMeasurement(text: string): number | null {
  const match = /^(\d*)(?:[.,](\d)(\d)?\d*)?$/.exec(text.trim())
  if (!match) return null
  const [, whole, tenth = '0', hundredth = '0'] = match
  const tenths = Number(whole) * 10 + Number(tenth) + (Number(hundredth) >= 5 ? 1 : 0)
  return tenths > 0 ? tenths / 10 : null
}

/** Parse a typed distance from a Corner: a Measurement, or 0 for right at the Corner. */
export function parseDistance(text: string): number | null {
  return /^0*(?:[.,]0*)?$/.test(text.trim()) && /\d/.test(text) ? 0 : parseMeasurement(text)
}

/** Parse a typed Corner angle in degrees, to the nearest tenth; a Corner is strictly between 0° and 180°. */
export function parseAngle(text: string): number | null {
  const degrees = parseMeasurement(text)
  return degrees !== null && degrees < 180 ? degrees : null
}

/** A length for display: decimal inches to a tenth, with the inch mark (DXF passes '"', as R12 text is ASCII). */
export const inches = (n: number, mark = '″') => `${n.toFixed(1)}${mark}`
