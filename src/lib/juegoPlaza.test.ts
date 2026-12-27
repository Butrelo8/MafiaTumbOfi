import { describe, expect, test } from 'bun:test'
import { adornos, ANCHO_ISLA, BLANCA, equis, GALIBO, ISLAS, PLAZA, PRADERA, PUESTO, TRAMO, TRAMOS } from './juegoOrilla'
import {
  ANCHO_CARRIL, crearPista, ENTRA, LIBRE, mover, rapidez, SALE, separacion, VMAX, volante, VUELTA, xCarril, type Carril, type Cosa,
} from './juegoPatrones'
import { plazaGeo } from './juegoPlaza'

/** The lanes' centres as the road is painted. */
const CARRILES = ([0, 1, 2] as Carril[]).map((c) => 1.72 + xCarril(c))
/** Half the truck with its mirrors. */
const MEDIA_TROCA = 1.1

/** A run of rows past `metros`. */
function pista(semilla: number, metros: number) {
  const siguiente = crearPista(semilla), filas: Cosa[][] = []
  while (!filas.length || filas.at(-1)![0].d < metros) filas.push(siguiente())
  return filas
}

describe('the plaza stretch', () => {
  const carreras = Array.from({ length: 200 }, (_, k) => pista(k * 7919 + 1, 4 * VUELTA))
  const enVuelta = (d: number) => ((d % VUELTA) + VUELTA) % VUELTA

  test('no car and no pickup from well before the islands to well after them, every lap', () => {
    let vueltas = 0
    for (const filas of carreras) for (const c of filas.flat()) {
      for (let n = -1; n < 6; n++) {
        const dentro = c.d >= LIBRE.desde + n * VUELTA && c.d < LIBRE.hasta + n * VUELTA
        if (dentro) throw new Error(`${c.tipo} at ${c.d.toFixed(1)} m (${enVuelta(c.d).toFixed(1)} of the lap)`)
      }
      vueltas = Math.max(vueltas, Math.floor(c.d / VUELTA))
    }
    expect(vueltas).toBeGreaterThanOrEqual(3)
    expect(LIBRE.desde).toBeLessThan(ENTRA - 40)
  })

  test('the first row past the plaza leaves room for a swipe held to the way out', () => {
    let filas = 0
    for (const carrera of carreras) for (const f of carrera) {
      for (let n = 0; n < 4; n++) {
        const salida = SALE + n * VUELTA, ultima = carrera.filter((o) => o[0].d < salida).at(-1)
        const primera = carrera.find((o) => o[0].d > salida)
        if (f === primera && ultima) {
          expect(f[0].d - salida).toBeGreaterThanOrEqual(separacion(VMAX))
          filas++
        }
      }
    }
    expect(filas).toBeGreaterThan(500)
  })

  test('however the lanes are swiped, the truck goes between the islands, and the held swipe is made on the way out', () => {
    let azar = 7
    const sorteo = () => (azar = (azar * 16807) % 2147483647) / 2147483647
    let sueltos = 0
    for (let n = 0; n < 600; n++) {
      // every starting lane, on the first lap and later ones, so at every speed
      const vuelta = n % 4, dt = [1 / 60, 1 / 30, 0.05][n % 3]
      let carril = (n % 3) as Carril, x = xCarril(carril), s = ENTRA + vuelta * VUELTA - 60
      const reten = volante()
      const girar = (lado: number) => { carril = Math.max(0, Math.min(2, carril + lado)) as Carril }
      let ultimoRetenido = 0
      while (s < SALE + vuelta * VUELTA + 2) {
        const v = rapidez(s)
        if (sorteo() < dt * 8) {
          const lado = sorteo() < 0.5 ? -1 : 1
          const nuevo = Math.max(0, Math.min(2, carril + lado)) as Carril
          const hecho = reten.pedir(lado, s, v, Math.abs(xCarril(nuevo) - x) / ANCHO_CARRIL)
          if (hecho) girar(hecho)
          ultimoRetenido = hecho ? 0 : lado
        }
        const suelto = reten.soltar(s)
        if (suelto) {
          expect(suelto).toBe(ultimoRetenido)
          expect(s).toBeGreaterThan(SALE + vuelta * VUELTA - 0.001)
          girar(suelto)
          ultimoRetenido = 0
          sueltos++
        }
        s += v * dt
        x = mover(x, carril, dt)
        if (s >= ENTRA + vuelta * VUELTA && s <= SALE + vuelta * VUELTA) {
          for (const isla of ISLAS) expect(Math.abs(1.72 + x - isla)).toBeGreaterThan(MEDIA_TROCA + ANCHO_ISLA / 2 - 0.3)
          expect(Math.abs(x - xCarril(carril))).toBeLessThan(0.05)
        }
      }
      expect(ultimoRetenido).toBe(0)
    }
    expect(sueltos).toBeGreaterThan(100)
  })

  test('a forgotten swipe is not made', () => {
    const reten = volante()
    expect(reten.pedir(1, ENTRA + 1, 20)).toBe(0)
    reten.olvidar()
    expect(reten.soltar(SALE + 1)).toBe(0)
  })
})

describe('the plaza shapes', () => {
  const g = plazaGeo(), p = g.attributes.position
  const triangulos = Array.from({ length: p.count / 3 }, (_, k) => [0, 1, 2].map((j) => ({ x: p.getX(k * 3 + j), y: p.getY(k * 3 + j), z: p.getZ(k * 3 + j) })))

  test('the three lanes are open, all the same width, up to above the camera', () => {
    for (const c of CARRILES) for (const t of triangulos) {
      const xs = t.map((v) => v.x), y = Math.min(...t.map((v) => v.y))
      if (Math.max(...xs) > c - 1.28 && Math.min(...xs) < c + 1.28 && y < GALIBO - 0.02) throw new Error(`in the lane at ${c.toFixed(2)}: ${JSON.stringify(t)}`)
    }
    const huecos = ISLAS.slice(1).map((isla, k) => isla - ISLAS[k] - ANCHO_ISLA)
    for (const h of huecos) expect(h).toBeCloseTo(huecos[0], 1)
    expect(huecos[0]).toBeGreaterThan(2.5)
  })

  test('nothing reaches the oncoming lanes or past the slice tramo', () => {
    for (const v of triangulos.flat()) {
      expect(v.x).toBeGreaterThan(-5.7)
      expect(v.z).toBeGreaterThanOrEqual(-(PLAZA.hasta - PLAZA.desde) - 0.001)
    }
    expect(PLAZA.desde).toBeGreaterThan((TRAMOS - 1) * TRAMO)
    expect(ISLAS.at(-1)).toBe(BLANCA)
  })
})

test('nothing else stands where the taco trailer is parked', () => {
  const x = equis(1, PUESTO.e)
  const encima = adornos(PRADERA).filter((o) => o.clase !== 'monte'
    && o.x + o.medio > x - PUESTO.izq && o.x - o.medio < x + PUESTO.der && Math.abs(o.z - PUESTO.d) < PUESTO.largo + o.largo)
  expect(encima).toEqual([])
})
