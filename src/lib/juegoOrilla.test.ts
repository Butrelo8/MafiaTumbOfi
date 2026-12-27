import { expect, test } from 'bun:test'
import { Quaternion, type BufferGeometry } from 'three'
import { adornos, CALZADA, contrario, CONTRARIA, inicioTramo, PERIODO, TRAMO, TRAMOS, type Variante } from './juegoOrilla'
import { mallasTramo } from './juegoMallas'
import { xCarril } from './juegoPatrones'

const VARIANTES: Variante[] = ['base', 'a', 'b', 'c']
/** Vertices of `g` that stand over a carriageway or the median. */
function sobreLaCalzada(g: BufferGeometry | null) {
  if (!g) return 0
  const p = g.attributes.position
  let n = 0
  for (let i = 0; i < p.count; i++) if (p.getX(i) > CALZADA.izq + 0.001 && p.getX(i) < CALZADA.der - 0.001) n++ // a millimetre for Float32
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

test.each(VARIANTES)('direction %s: nothing stands on asphalt, neither its place nor its shape', (v) => {
  for (let i = 0; i < TRAMOS; i++) {
    const lista = adornos(v, i)
    expect(lista.length).toBeGreaterThan(50)
    for (const o of lista) {
      expect([o.clase, o.x - o.medio >= CALZADA.der || o.x + o.medio <= CALZADA.izq]).toEqual([o.clase, true])
      expect(o.z).toBeGreaterThanOrEqual(0)
      expect(o.z).toBeLessThanOrEqual(TRAMO)
    }
    const m = mallasTramo(lista, new Quaternion(), i)
    expect([i, sobreLaCalzada(m.solido), sobreLaCalzada(m.letrero)]).toEqual([i, 0, 0])
  }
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
