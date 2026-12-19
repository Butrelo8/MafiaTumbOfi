import { expect, test } from 'bun:test'
import { crearSondeo } from './vivoSondeo'

test('probes each settled stop and probes it again on return', () => {
  const sondear = crearSondeo()
  for (let i = 0; i < 100; i++) expect(sondear(0, false, true, 50)).toBeNull()
  for (let i = 0; i < 60; i++) expect(sondear(0, true, true, 16)).toBeNull()
  expect(sondear(0, true, true, 16)).toBe(16)
  expect(sondear(0, true, true, 50)).toBeNull()
  for (let i = 0; i < 100; i++) expect(sondear(1, true, false, 50)).toBeNull()
  for (let i = 0; i < 60; i++) expect(sondear(1, true, true, 25)).toBeNull()
  expect(sondear(1, true, true, 25)).toBe(25)
  for (let i = 0; i < 60; i++) expect(sondear(0, true, true, 30)).toBeNull()
  expect(sondear(0, true, true, 30)).toBe(30)
})
