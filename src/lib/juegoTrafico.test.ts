import { describe, expect, test } from 'bun:test'
import type { Cosa } from './juegoPatrones'
import { esGrande, escalaTrafico, MODELOS_TRAFICO, modeloTrafico, pinturaTrafico } from './juegoTrafico'

describe('traffic models', () => {
  test('the existing pattern draws reach all six models and mark the bus and box truck as large', () => {
    const indices = new Set<number>()
    for (let modelo = 0; modelo < 3; modelo++) for (let color = 0; color < 5; color++) indices.add(modeloTrafico({ modelo, color }))
    expect([...indices].sort()).toEqual([0, 1, 2, 3, 4, 5])
    expect(MODELOS_TRAFICO.map((m) => m.grande)).toEqual([false, false, false, false, true, true])
    expect(esGrande({ tipo: 'coche', modelo: 0, color: 4 })).toBe(true)
    expect(esGrande({ tipo: 'coche', modelo: 1, color: 0 })).toBe(true)
  })

  test('every model gets a shadow and tail lamps, and bodies stay within their collision width and length', () => {
    expect(MODELOS_TRAFICO.every((m) => m.sombra && m.lucesCola)).toBe(true)
    expect(escalaTrafico(2, 5.2, 2.6)).toBeCloseTo(4.4 / 5.2)
    expect(escalaTrafico(3, 5, 2.55)).toBeCloseTo(4.4 / 5)
    expect(escalaTrafico(4, 6, 2.74)).toBe(1)
    expect(escalaTrafico(5, 9.52, 4.34)).toBe(1)
  })

  test('cars beside each other in a row never share a paint', () => {
    const a: Cosa = { d: 55, carril: 0, tipo: 'coche', modelo: 0, color: 2 }
    const b: Cosa = { d: 55, carril: 1, tipo: 'coche', modelo: 1, color: 2 }
    expect(pinturaTrafico(a, [a, b])).toBe(2)
    expect(pinturaTrafico(b, [a, b])).toBe(3)
    b.color = 4
    expect(pinturaTrafico(a, [a, b])).not.toBe(pinturaTrafico(b, [a, b]))
  })

  test('a full row of three cars has no matching neighbours', () => {
    const row: Cosa[] = [0, 1, 2].map((carril) => ({ d: 55, carril: carril as 0 | 1 | 2, tipo: 'coche', modelo: 0, color: 2 }))
    const paints = row.map((c) => pinturaTrafico(c, row))
    expect(paints).toEqual([2, 3, 2])
    expect(paints[0]).not.toBe(paints[1])
    expect(paints[1]).not.toBe(paints[2])
  })
})
