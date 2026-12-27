import { describe, expect, test } from 'bun:test'
import {
  CAMBIO, LARGO_CHOQUE, LARGO_COCHE, REACCION, TROCA, VMAX, choca, crearPista, mover, rapidez, separacion, xCarril, type Carril, type Cosa,
} from './juegoPatrones'

const CARRILES: Carril[] = [0, 1, 2]
const CENTRO = (TROCA.frente - TROCA.cola) / 2
const libres = (fila: Cosa[]) => CARRILES.filter((c) => !fila.some((x) => x.tipo === 'coche' && x.carril === c))

/** Drives from lane `a`, just past the car row `i`, waits the reaction time, asks for lane `b` and goes on past row `j`,
 * with the game's own movement and hit test. True when nothing is hit. */
function pasa(i: Cosa[], j: Cosa[], a: Carril, b: Carril, dt = 1 / 60) {
  const coches = [...i, ...j].filter((c) => c.tipo === 'coche')
  const fin = coches.at(-1)!.d - CENTRO + LARGO_CHOQUE + 0.1
  let s = i[0].d - CENTRO + LARGO_CHOQUE + 0.01, x = xCarril(a), t = 0
  while (s < fin) {
    t += dt
    s += rapidez(s) * dt
    x = mover(x, t < REACCION ? a : b, dt)
    if (coches.some((c) => choca(c.d - s, xCarril(c.carril) - x))) return false
  }
  return true
}

function pista(semilla: number, filas: number) {
  const siguiente = crearPista(semilla)
  return Array.from({ length: filas }, siguiente)
}

describe('crearPista', () => {
  // 200 runs of 60 rows: past 2 km each, so well beyond the top speed
  const carreras = Array.from({ length: 200 }, (_, k) => pista(k * 7919 + 1, 60))

  test('every row leaves a free lane and the runs reach the top speed', () => {
    for (const filas of carreras) {
      for (const f of filas) expect(libres(f).length).toBeGreaterThan(0)
      expect(rapidez(filas.at(-1)![0].d)).toBe(VMAX)
    }
  })

  test('every free lane of a row reaches every free lane of the next', () => {
    let probados = 0
    for (const filas of carreras) for (let n = 1; n < filas.length; n++) {
      const [i, j] = [filas[n - 1], filas[n]]
      expect(j[0].d - i[0].d).toBeGreaterThanOrEqual(separacion(rapidez(i[0].d)))
      for (const a of libres(i)) for (const b of libres(j)) {
        if (!pasa(i, j, a, b)) throw new Error(`blocked: row ${n} at ${j[0].d.toFixed(0)} m, lane ${a} -> ${b}`)
        probados++
      }
    }
    expect(probados).toBeGreaterThan(20000)
  }, 60000)

  test('the drive check does catch a wall', () => {
    const fila = (d: number, carriles: Carril[]): Cosa[] => carriles.map((carril) => ({ d, carril, tipo: 'coche', modelo: 0, color: 0 }))
    expect(pasa(fila(500, [1, 2]), fila(511, [0, 1]), 0, 2)).toBe(false)
  })

  test('the first row leaves three seconds', () => {
    for (const filas of carreras) expect((filas[0][0].d - LARGO_CHOQUE) / rapidez(0)).toBeGreaterThan(3)
  })

  test('a coin line never leads into a car', () => {
    let monedas = 0, extras = 0
    for (const filas of carreras) {
      const todo = filas.flat()
      for (const m of todo) {
        if (m.tipo === 'coche') continue
        monedas++
        if (m.tipo !== 'moneda') extras++
        const coches = todo.filter((c) => c.tipo === 'coche' && c.carril === m.carril)
        for (const c of coches) expect(Math.abs(c.d - m.d)).toBeGreaterThan(LARGO_COCHE / 2 + 0.5)
        const delante = coches.find((c) => c.d > m.d)
        if (delante) expect(delante.d - m.d).toBeGreaterThan(LARGO_CHOQUE + CENTRO + rapidez(m.d) * (REACCION + CAMBIO))
      }
    }
    expect(monedas).toBeGreaterThan(10000)
    expect(extras / monedas).toBeGreaterThan(0.01)
    expect(extras / monedas).toBeLessThan(0.1)
  })

  test('the same seed gives the same road', () => {
    expect(pista(5, 20)).toEqual(pista(5, 20))
    expect(pista(5, 20)).not.toEqual(pista(6, 20))
  })
})
