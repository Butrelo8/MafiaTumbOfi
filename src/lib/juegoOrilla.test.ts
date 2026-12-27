import { expect, test } from 'bun:test'
import type { BufferGeometry } from 'three'
import { adornos, altura, BLANCA, BORDE, CALZADA, ESPEJO, contrario, CONTRARIA, GALIBO, GRUPOS, inicioTramo, PERIODO, TRAMO, TRAMOS } from './juegoOrilla'
import { mallasTramo } from './juegoMallas'
import { xCarril } from './juegoPatrones'

/** Triangles of `g` that hang over the lanes or the median lower than the overpass clears, or over a shoulder lower than
 * 4.8 m, where only the direction board reaches. */
function sobreLaCalzada(g: BufferGeometry | null) {
  if (!g) return 0
  const p = g.attributes.position
  let n = 0
  for (let i = 0; i < p.count; i += 3) {
    const xs = [p.getX(i), p.getX(i + 1), p.getX(i + 2)], y = Math.min(p.getY(i), p.getY(i + 1), p.getY(i + 2))
    // a millimetre for Float32
    const sobre = (a: number, b: number) => Math.max(...xs) > a + 0.001 && Math.min(...xs) < b - 0.001
    if (sobre(ESPEJO - BLANCA, BLANCA) && y < GALIBO - 0.001) n++
    else if (sobre(CALZADA.izq, CALZADA.der) && y < 4.8) n++
  }
  return n
}

test('both carriageways hold three lanes and do not touch', () => {
  // the truck's lanes, centred on 1.72
  for (const c of [0, 1, 2] as const) {
    expect(1.72 + xCarril(c) - 1.75).toBeGreaterThan(CONTRARIA.der)
    expect(1.72 + xCarril(c) + 1.75).toBeLessThan(CALZADA.der)
  }
  expect(CONTRARIA.der - CONTRARIA.izq).toBeGreaterThanOrEqual(3 * 3.495)
})

test('nothing stands on asphalt, neither its place nor its shape', () => {
  for (let i = 0; i < TRAMOS; i++) {
    const lista = adornos(i)
    expect(lista.length).toBeGreaterThan(50)
    for (const o of lista) {
      expect([o.clase, o.x - o.medio >= CALZADA.der || o.x + o.medio <= CALZADA.izq]).toEqual([o.clase, true])
      expect(o.z).toBeGreaterThanOrEqual(0)
      expect(o.z).toBeLessThanOrEqual(TRAMO)
    }
    const m = mallasTramo(i, lista)
    expect([i, sobreLaCalzada(m.solido)]).toEqual([i, 0])
  }
})

test('the ground is level at the road, has a ditch and a bank, and joins up where the slice repeats', () => {
  for (const lado of [-1, 1]) {
    for (let d = 0; d < PERIODO; d += 1) {
      expect(altura(lado, BORDE, d)).toBe(0)
      for (let e = BORDE; e < 120; e += 2.5) {
        expect(altura(lado, e, d + PERIODO)).toBeCloseTo(altura(lado, e, d), 6)
        // no step from one metre of road to the next
        expect(Math.abs(altura(lado, e, d + 1) - altura(lado, e, d))).toBeLessThan(0.6)
      }
    }
  }
  expect(altura(1, 3.5, 86)).toBeCloseTo(-0.6, 5)
  expect(altura(1, 7, 86)).toBeCloseTo(0.45, 5)
  expect(altura(1, 10, 145)).toBeGreaterThan(5) // the cutting
  expect(altura(-1, 10, 145)).toBeLessThan(2)
  expect(Math.abs(altura(1, 10, 240))).toBeLessThan(0.01) // the shop's apron
})

test('trees stand in groups of three to seven, one alone at most, with open field between groups on a side', () => {
  const todos = GRUPOS.flatMap((g, i) => g.map(([lado, , z, , n]) => ({ lado, en: i * TRAMO + z, n })))
  expect(todos.filter((g) => g.n === 1).length).toBeLessThanOrEqual(1)
  for (const g of todos) expect(g.n === 1 || (g.n >= 3 && g.n <= 7)).toBe(true)
  for (const lado of [-1, 1]) {
    const en = todos.filter((g) => g.lado === lado).map((g) => g.en).sort((a, b) => a - b)
    // centres apart by the two groups' reach (11 m each) and at least 30 m of field
    en.forEach((d, k) => expect((en[(k + 1) % en.length] - d + PERIODO) % PERIODO).toBeGreaterThanOrEqual(52))
  }
})

test('every stand keeps its tree', () => {
  const plantados = Array.from({ length: TRAMOS }, (_, i) => adornos(i).filter((o) => o.clase === 'arbol').length)
  expect(plantados).toEqual(GRUPOS.map((g) => g.length))
})

test('the overpass clears the camera', () => {
  expect(GALIBO).toBeGreaterThan(9.6) // the camera's height in scripts/juego/escena.ts
})

test('over a long run the tramos cover everything on screen, once', () => {
  for (let camino = 0; camino < 40 * PERIODO; camino += 3.7) {
    const inicios = Array.from({ length: TRAMOS }, (_, i) => inicioTramo(i, camino)).sort((a, b) => a - b)
    for (let k = 1; k < TRAMOS; k++) expect(inicios[k] - inicios[k - 1]).toBeCloseTo(TRAMO, 6)
    expect(inicios[0]).toBeLessThan(-30)
    expect(inicios.at(-1)! + TRAMO).toBeGreaterThan(240)
  }
})

test('a car comes the other way now and then, always on the other carriageway and always nearer', () => {
  let antes: number | null = null, pasadas = 0, visto = 0
  for (let s = 0; s < 20000; s += 1) {
    const c = contrario(s)
    if (c) {
      visto++
      expect(c.x).toBeGreaterThan(CONTRARIA.izq + 1)
      expect(c.x).toBeLessThan(CONTRARIA.der - 1)
      if (antes === null) pasadas++
      else expect(c.rel).toBeLessThan(antes)
    }
    antes = c ? c.rel : null
  }
  expect(pasadas).toBeGreaterThan(40)
  expect(visto / 20000).toBeLessThan(0.6)
})
