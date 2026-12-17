import { describe, expect, test } from 'bun:test'
import { atenuarBarrido, barridoPoste } from './vivoBarrido'

describe('streetlight sweep', () => {
  test('crosses the dash only while a pole passes', () => {
    expect(barridoPoste(-11).fuerza).toBe(0)
    expect(barridoPoste(0)).toEqual({ x: 1.75, fuerza: 1 })
    expect(barridoPoste(11).fuerza).toBe(0)
    expect(barridoPoste(-5).x).toBeLessThan(barridoPoste(5).x)
  })
  test('low fps fades to the base bake and can recover', () => {
    expect(atenuarBarrido(1, false, 0.3)).toBe(0.5)
    expect(atenuarBarrido(0.5, false, 0.3)).toBe(0)
    expect(atenuarBarrido(0, true, 0.6)).toBe(1)
  })
})
