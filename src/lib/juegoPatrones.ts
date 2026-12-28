// The truck game's rules, with no three.js: what comes down the road, how the truck changes lane and what counts as a hit.
// The page and the test import the same numbers, so what the test proves holds in the game.
// `d` is metres along the road; the truck's origin is at distance `s`, and `rel` = d - s.
import { FACTOR_CAMINO, PERIODO, PLAZA } from './juegoOrilla'

export const ANCHO_CARRIL = 3.495
export const LARGO_COCHE = 4.4
/** Metres from the truck's origin to its nose and to its tail. */
export const TROCA = { frente: 2.94, cola: 1.99 }
export const CENTRO = (TROCA.frente - TROCA.cola) / 2
/** Seconds to move one lane. */
export const CAMBIO = 0.22
/** Seconds every pattern leaves to see the next row and decide, on top of the move itself. */
export const REACCION = 0.5
export const V0 = 16, VMAX = 32
/** The speed the cars close at, m/s, by distance driven: the top after 1 km (about 40 s). */
export const rapidez = (s: number) => Math.min(VMAX, V0 + s * 0.016)
/** The least distance between two rows of cars: both bodies, plus the reaction and a move across two lanes. */
export const separacion = (v: number) => LARGO_COCHE + TROCA.frente + TROCA.cola + v * (2 * CAMBIO + REACCION)

/** The toll plaza comes by every `VUELTA` metres driven. */
export const VUELTA = PERIODO / FACTOR_CAMINO
/** Metres driven while some of the truck is beside the plaza's islands: from its nose reaching them to its tail leaving. */
export const ENTRA = (PLAZA.desde - TROCA.frente) / FACTOR_CAMINO
export const SALE = (PLAZA.hasta + TROCA.cola) / FACTOR_CAMINO
/** No row of cars and no pickup from here to here: 48 m before the islands, and after them room to move again. */
export const LIBRE = { desde: PLAZA.desde / FACTOR_CAMINO - 48, hasta: SALE + separacion(VMAX) + 1 }
const modulo = (a: number, n: number) => ((a % n) + n) % n
export const enLibre = (d: number) => modulo(d - LIBRE.desde, VUELTA) < LIBRE.hasta - LIBRE.desde
/** The first metre past the free stretch `d` is in. */
export const trasLibre = (d: number) => d + (LIBRE.hasta - LIBRE.desde) - modulo(d - LIBRE.desde, VUELTA) + 0.01
/** Whether a move of `carriles` lanes asked for at `s` metres, at speed `v`, is over before the islands, or starts past
 * them. A second swipe on the way makes the move longer than one lane. */
export const puedeGirar = (s: number, v: number, carriles = 1) => modulo(SALE - s, VUELTA) > SALE - ENTRA + v * CAMBIO * carriles + 2

/** A lane change that would still be under way beside the islands waits: only the latest one, made once the truck is out.
 * `pedir` returns the side to turn to now and `soltar` the held one once it is due (-1 or 1), or 0. */
export function volante() {
  let retenido = 0, salida = 0
  return {
    pedir(lado: number, s: number, v: number, carriles = 1) {
      retenido = puedeGirar(s, v, carriles) ? 0 : lado
      if (retenido) salida = s + modulo(SALE - s, VUELTA)
      return retenido ? 0 : lado
    },
    soltar(s: number) {
      const lado = s > salida ? retenido : 0
      if (lado) retenido = 0
      return lado
    },
    olvidar() { retenido = 0 },
  }
}

/** The plaza's barriers, 0 lowered to 1 up, `falta` road metres short of the islands: up well before the truck gets there. */
export const alzada = (falta: number) => Math.min(1, Math.max(0, (62 - falta) / 30))

export type Carril = 0 | 1 | 2
/** Lane 1 is the middle one, at x 0. */
export const xCarril = (c: Carril) => (c - 1) * ANCHO_CARRIL
export const mover = (x: number, carril: Carril, dt: number) => {
  const falta = xCarril(carril) - x, paso = (ANCHO_CARRIL / CAMBIO) * dt
  return x + Math.max(-paso, Math.min(paso, falta))
}

/** The trailer truck (trailer.glb): always in the right lane, and slower than the cars, so that it comes at the player
 * `1 + deriva` times as fast as they do. Its `d` is where it would be `s` metres driven when the two are level. */
export const CAMION = {
  largo: 16.03, deriva: 0.15, carril: 2 as const,
  /** As `LARGO_CHOQUE` and `ANCHO_CHOQUE`, for its length and its 2.64 m. */
  choque: (16.03 + TROCA.frente + TROCA.cola) / 2 - 0.35, ancho: 2.25,
}
/** Metres from the player's origin to a thing's middle. */
export const relDe = (c: { d: number; tipo: Tipo }, s: number) => (c.tipo === 'camion' ? (c.d - s) * (1 + CAMION.deriva) : c.d - s)
/** Where the road's next trailer truck may not be: its way past would take it through the plaza's booths. */
const juntoCaseta = (d: number) => modulo(d - (LIBRE.desde - 42), VUELTA) < LIBRE.hasta - LIBRE.desde + 58
/** Metres of `d` past its own that the truck's model covers while it is on screen: no car of its lane there. */
const ESTELA = 42

/** Half the two lengths, a little forgiving. */
export const LARGO_CHOQUE = (LARGO_COCHE + TROCA.frente + TROCA.cola) / 2 - 0.35
export const ANCHO_CHOQUE = 1.9
export const choca = (rel: number, dx: number, camion = false) =>
  Math.abs(rel - CENTRO) < (camion ? CAMION.choque : LARGO_CHOQUE) && Math.abs(dx) < (camion ? CAMION.ancho : ANCHO_CHOQUE)
export const alcanza = (rel: number, dx: number) => Math.abs(rel - CENTRO) < 2.9 && Math.abs(dx) < 1.6

export const PUNTOS = { moneda: 10, fresa: 50, alien: 100 }
export type Tipo = 'coche' | 'camion' | keyof typeof PUNTOS
export interface Cosa { d: number; carril: Carril; tipo: Tipo; modelo: number; color: number }

function azar(semilla: number) {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Each call gives the next row: one or two cars side by side (never three), and maybe a line of coins up a lane that is
 * free at that row. Now and then the row is the trailer truck, once `hayCamion` says its model is there; the rows beside
 * it hold one car at most, out of its lane, and the next one waits until it can be passed. */
export function crearPista(semilla: number, hayCamion: () => boolean = () => true) {
  const r = azar(semilla), entero = (n: number) => Math.floor(r() * n)
  // its own draws, so that where the trucks come does not change the cars
  const rc = azar(semilla ^ 0x5bd1e995)
  let fila = 0, camion = 340 + rc() * 60, desde = 0, hasta = 0
  return (): Cosa[] => {
    const antes = fila
    // the first row leaves three seconds; later the slack over the least distance shrinks
    fila = antes ? antes + separacion(rapidez(antes + 40)) + r() * rapidez(antes) * Math.max(0.15, 0.8 - antes / 1500) : 55
    // past the truck: far enough that whoever passed it can still take any lane
    if (antes < hasta) fila = Math.max(fila, desde + CAMION.choque + separacion(rapidez(antes + 40)))
    if (enLibre(fila)) fila = trasLibre(fila) // the toll plaza's stretch holds no cars
    const esCamion = fila >= camion && fila >= hasta && hayCamion() && !juntoCaseta(fila + 4.5)
    if (esCamion) {
      desde = fila + 4.5 // its `d`: the hit box then starts about where a car's would at `fila`
      hasta = desde + ESTELA
      camion = desde + 420 + rc() * 300
    }
    const junto = fila < hasta
    let libre = entero(3) as Carril
    const otros = ([0, 1, 2] as Carril[]).filter((c) => c !== libre)
    let coches = r() < Math.min(0.6, 0.15 + antes / 1500) ? otros : [otros[entero(2)]]
    if (junto) {
      // the truck has the right lane: one car at most beside it, and the free lane is never the truck's (a row whose one
      // car was to be in that lane puts it beside the free lane instead)
      const uno = coches.find((c) => c !== CAMION.carril) ?? ((1 - libre) as Carril)
      coches = esCamion ? [] : [uno]
      libre = (1 - uno) as Carril
    }
    const cosas: Cosa[] = coches.map((carril) => ({ d: fila, carril, tipo: 'coche', modelo: entero(3), color: entero(5) }))
    if (r() < 0.7) {
      const atras = Math.max(antes ? antes + LARGO_COCHE : 12, fila + 2 - (2 + entero(5)) * 3.2)
      for (let d = fila + 2; d >= atras; d -= 3.2) cosas.push({ d, carril: libre, tipo: 'moneda', modelo: 0, color: 0 })
      if (cosas.length > coches.length && r() < 0.16) cosas[coches.length].tipo = r() < 0.7 ? 'fresa' : 'alien' // the line's far end
    }
    if (esCamion) cosas.unshift({ d: desde, carril: CAMION.carril, tipo: 'camion', modelo: 0, color: 0 })
    // no pickup in the plaza's stretch, nor in the truck's lane where its model reaches (a line can run back into either)
    return cosas.filter((c) => c.tipo === 'coche' || c.tipo === 'camion' || (!enLibre(c.d) && !(c.carril === CAMION.carril && c.d < hasta)))
  }
}
