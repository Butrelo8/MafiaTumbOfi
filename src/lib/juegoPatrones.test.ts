import { describe, expect, test } from 'bun:test'
import {
  CAMBIO, CAMION, LARGO_CHOQUE, LARGO_COCHE, REACCION, TROCA, VMAX, choca, crearPista, mover, rapidez, relDe, separacion, xCarril,
  type Carril, type Cosa,
} from './juegoPatrones'
import { ATRAS, FACTOR_CAMINO, PERIODO, PLAZA } from './juegoOrilla'

const CARRILES: Carril[] = [0, 1, 2]
const CENTRO = (TROCA.frente - TROCA.cola) / 2
const esCoche = (c: Cosa) => c.tipo === 'coche' || c.tipo === 'camion'
const esPremio = (c: Cosa) => !esCoche(c)
/** The metres driven between which a car or the truck is beside the player's truck. */
function tramo(c: Cosa): [number, number] {
  if (c.tipo !== 'camion') return [c.d - CENTRO - LARGO_CHOQUE, c.d - CENTRO + LARGO_CHOQUE]
  const k = 1 + CAMION.deriva
  return [c.d - (CENTRO + CAMION.choque) / k, c.d - (CENTRO - CAMION.choque) / k]
}
const libres = (fila: Cosa[]) => CARRILES.filter((c) => !fila.some((x) => esCoche(x) && x.carril === c))
/** Whether the player at `x` is into `c`, `s` metres driven, by the game's own hit test. */
const toca = (c: Cosa, s: number, x: number) => choca(relDe(c, s), xCarril(c.carril) - x, c.tipo === 'camion')

/** Drives from lane `a`, just past the row `i`, waits the reaction time, asks for lane `b` and goes on past row `j`, with
 * the game's own movement and hit test. `camiones` are the trucks about. True when nothing is hit. */
function pasa(i: Cosa[], j: Cosa[], a: Carril, b: Carril, camiones: Cosa[] = [], dt = 1 / 60) {
  const coches = [...[...i, ...j].filter((c) => c.tipo === 'coche'), ...camiones]
  const desde = Math.max(...i.filter(esCoche).map((c) => tramo(c)[1])) + 0.01
  const fin = Math.max(...j.filter(esCoche).map((c) => tramo(c)[1])) + 0.1
  let s = desde, x = xCarril(a), t = 0
  while (s < fin) {
    t += dt
    s += rapidez(s) * dt
    x = mover(x, t < REACCION ? a : b, dt)
    if (coches.some((c) => toca(c, s, x))) return false
  }
  return true
}

function pista(semilla: number, filas: number, hayCamion?: () => boolean) {
  const siguiente = crearPista(semilla, hayCamion)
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

  test('every free lane of a row reaches every free lane of the next, past the trailer truck too', () => {
    let probados = 0, conCamion = 0
    for (const filas of carreras) {
      const camiones = filas.flat().filter((c) => c.tipo === 'camion')
      for (let n = 1; n < filas.length; n++) {
        const [i, j] = [filas[n - 1], filas[n]]
        // where the row begins, whether it is cars or the truck
        expect(Math.min(...j.filter(esCoche).map((c) => tramo(c)[0]))).toBeGreaterThan(Math.max(...i.filter(esCoche).map((c) => tramo(c)[1])) + 0.6 * rapidez(i[0].d))
        for (const a of libres(i)) for (const b of libres(j)) {
          if (!pasa(i, j, a, b, camiones)) throw new Error(`blocked: row ${n} at ${j[0].d.toFixed(0)} m, lane ${a} -> ${b}`)
          probados++
          if (i[0].tipo === 'camion' || j[0].tipo === 'camion') conCamion++
        }
      }
    }
    expect(probados).toBeGreaterThan(20000)
    expect(conCamion).toBeGreaterThan(2000)
  }, 60000)

  test('a self-driven truck gets past every trailer truck of long runs', () => {
    let adelantados = 0
    for (let k = 0; k < 300; k++) {
      const siguiente = crearPista(k * 104729 + 3), dt = [1 / 60, 1 / 30, 0.05][k % 3]
      let cosas: Cosa[] = [], horizonte = 0, s = 0, x = 0, carril: Carril = 1, visto = 0, hecho = -1
      while (s < 4000) {
        while (horizonte < s + 220) { const fila = siguiente(); cosas.push(...fila); horizonte = fila[0].d }
        // the next row not yet passed: take its nearest free lane, a reaction time after passing the one before
        const delante = cosas.filter((c) => esCoche(c) && tramo(c)[1] > s)
        const d = Math.min(...delante.map((c) => tramo(c)[1]))
        if (d !== hecho) { hecho = d; visto = 0 }
        visto += dt
        if (visto > REACCION) {
          const fila = delante.filter((c) => Math.abs(tramo(c)[1] - d) < 0.01)
          carril = libres(fila).sort((p, q) => Math.abs(p - carril) - Math.abs(q - carril))[0]
        }
        s += rapidez(s) * dt
        x = mover(x, carril, dt)
        const choque = cosas.find((c) => esCoche(c) && toca(c, s, x))
        if (choque) throw new Error(`run ${k}: hit ${choque.tipo} at ${s.toFixed(0)} m`)
        cosas = cosas.filter((c) => {
          const queda = relDe(c, s) > -30
          if (!queda && c.tipo === 'camion') adelantados++
          return queda
        })
      }
    }
    expect(adelantados).toBeGreaterThan(1500)
  }, 60000)

  test('the trailer truck keeps the right lane to itself, one at a time, far from the plaza', () => {
    let camiones = 0
    for (const filas of carreras) {
      const todo = filas.flat(), suyos = todo.filter((c) => c.tipo === 'camion')
      for (const [n, t] of suyos.entries()) {
        camiones++
        expect(t.carril).toBe(CAMION.carril)
        if (n) expect(t.d - suyos[n - 1].d).toBeGreaterThanOrEqual(420)
        // nothing else in its lane where its model reaches while it is on screen
        for (const o of todo) if (o !== t && o.carril === t.carril) expect(o.d < t.d - 24 || o.d >= t.d + 42 - 0.001).toBe(true)
        // on screen, it and the plaza's booths are never in the same place
        for (let s = t.d - 180; s < t.d + 30; s += 0.5) {
          const rel = relDe(t, s), plaza = ((((PLAZA.desde - s * FACTOR_CAMINO + ATRAS) % PERIODO) + PERIODO) % PERIODO) - ATRAS
          if (rel < -30 || rel > 200 || plaza > 240) continue
          const juntos = rel + CAMION.largo / 2 > plaza && rel - CAMION.largo / 2 < plaza + (PLAZA.hasta - PLAZA.desde)
          if (juntos) throw new Error(`truck at ${t.d.toFixed(0)} m in the booths, ${s.toFixed(0)} m driven`)
        }
      }
    }
    expect(camiones).toBeGreaterThan(500)
  })

  test('every car and pickup is in a lane', () => {
    const fuera = carreras.flat(2).filter((c) => !CARRILES.includes(c.carril))
    expect(fuera.length).toBe(0)
  })

  test('with no model for it there is no trailer truck', () => {
    expect(pista(5, 60, () => false).flat().some((c) => c.tipo === 'camion')).toBe(false)
  })

  test('the hit box is the truck\'s own length', () => {
    const medio = CAMION.largo / 2
    // nose to tail, a hand short of touching and a hand into it
    expect(choca(TROCA.frente + medio + 0.5, 0, true)).toBe(false)
    expect(choca(TROCA.frente + medio - 0.6, 0, true)).toBe(true)
    expect(choca(-TROCA.cola - medio - 0.5, 0, true)).toBe(false)
    expect(choca(-TROCA.cola - medio + 0.6, 0, true)).toBe(true)
    expect(choca(0, xCarril(2) - xCarril(1), true)).toBe(false)
  })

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
        if (!esPremio(m)) continue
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
