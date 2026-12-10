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
