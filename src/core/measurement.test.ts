import { expect, test } from 'vitest'
import { parseAngle, parseDistance, parseMeasurement } from './measurement'

test('a Measurement is decimal inches, kept to the nearest tenth', () => {
  expect(parseMeasurement('148.3')).toBe(148.3)
  expect(parseMeasurement('148')).toBe(148)
  expect(parseMeasurement(' 96.04 ')).toBe(96)
  expect(parseMeasurement('96.05')).toBe(96.1)
})

test('anything that is not a positive length is not a Measurement', () => {
  for (const text of ['', '  ', 'abc', '0', '-12', '12ft', '1e3']) expect(parseMeasurement(text)).toBeNull()
})

test('a decimal comma or a leading point is accepted, as phone keypads may type them', () => {
  expect(parseMeasurement('12,5')).toBe(12.5)
  expect(parseMeasurement('.5')).toBe(0.5)
})

test('a distance from a Corner may be 0, but never negative', () => {
  for (const text of ['0', '0.0', ' 0 ', '.0', '0,0']) expect(parseDistance(text)).toBe(0)
  expect(parseDistance('12.5')).toBe(12.5)
  for (const text of ['', ' ', '.', '-1', '-0', 'abc']) expect(parseDistance(text)).toBeNull()
})

test('a Corner angle is degrees strictly between 0 and 180', () => {
  expect(parseAngle('135')).toBe(135)
  expect(parseAngle('92,5')).toBe(92.5)
  for (const text of ['', '0', '180', '200', '-90', 'abc']) expect(parseAngle(text)).toBeNull()
})
