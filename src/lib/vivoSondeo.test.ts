import { expect, test } from 'bun:test'
import { crearSondeo, dprTelefono } from './vivoSondeo'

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

test('a phone keeps its DPR under a 30 fps cap and steps down one notch at a time when it is slower than that', () => {
  for (const med of [16.7, 33.3, 34.5]) expect(dprTelefono(med, 3)).toBeNull()
  expect([3, 2, 1.5, 1.25, 1].map((d) => dprTelefono(50, d))).toEqual([2, 1.5, 1.25, 1, null])
  expect(dprTelefono(50, 2.625)).toBe(2)
})

test('the same stop can be probed again after a step', () => {
  const sondear = crearSondeo()
  for (let i = 0; i < 61; i++) sondear(1, true, true, 50)
  expect(sondear(1, true, true, 50)).toBeNull()
  sondear.repetir()
  for (let i = 0; i < 60; i++) expect(sondear(1, true, true, 20)).toBeNull()
  expect(sondear(1, true, true, 20)).toBe(20)
})
