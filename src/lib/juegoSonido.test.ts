import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { esperaCarril, mezcla, porPasar, tono, type Ficha } from './juegoSonido'
import { ANCHO_CARRIL, CAMBIO } from './juegoPatrones'

const ficha: Ficha = JSON.parse(readFileSync('public/juego/sonido/sounds.json', 'utf8'))

test('every file the game asks for is there', () => {
  const nombres = [...ficha.engine.loops.map((l) => l.file), ...Object.keys(ficha.gains).map((n) => `${n}.m4a`)]
  for (const n of nombres) expect(existsSync(`public/juego/sonido/${n}`)).toBe(true)
})

test('the engine pitch follows its points', () => {
  const p = ficha.engine.pitch_points
  for (const [v, t] of p) expect(tono(p, v)).toBeCloseTo(t, 6)
  // linear between neighbours, a gear shift included, and flat past the ends
  p.slice(1).forEach(([b, pb], i) => expect(tono(p, (p[i][0] + b) / 2)).toBeCloseTo((p[i][1] + pb) / 2, 6))
  expect(tono(p, 10)).toBe(p[0][1])
  expect(tono(p, 40)).toBe(p[p.length - 1][1])
})

test('the loops cross with equal power, two at most', () => {
  for (let v = 14; v <= 34; v += 0.5) {
    const m = mezcla([16, 23, 32], v)
    expect(m.reduce((a, x) => a + x * x, 0)).toBeCloseTo(1, 6)
    expect(m.filter((x) => x > 1e-9).length).toBeLessThanOrEqual(2)
  }
  expect(mezcla([16, 23, 32], 23)[1]).toBeCloseTo(1, 6)
})

test('a second swipe the same way sounds as the truck crosses the first lane', () => {
  expect(esperaCarril(0, 1, 2)).toBe(0) // standing in its lane
  expect(esperaCarril(-ANCHO_CARRIL, 1, 2)).toBeCloseTo(CAMBIO, 6) // just swiped 0 → 1, now 1 → 2
  expect(esperaCarril(-ANCHO_CARRIL / 2, 1, 2)).toBeCloseTo(CAMBIO / 2, 6)
  expect(esperaCarril(-ANCHO_CARRIL / 2, 1, 0)).toBe(0) // turning back: at once
})

test('a pass starts half a second before the car is level, not after', () => {
  expect(porPasar(0.475 + 16 * 0.5, 16, 0.5)).toBe(true)
  expect(porPasar(0.475 + 16 * 0.51, 16, 0.5)).toBe(false)
  expect(porPasar(-3, 16, 0.5)).toBe(false)
})
