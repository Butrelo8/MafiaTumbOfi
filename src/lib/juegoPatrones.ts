// The truck game's rules, with no three.js: what comes down the road, how the truck changes lane and what counts as a hit.
// The page and the test import the same numbers, so what the test proves holds in the game.
// `d` is metres along the road; the truck's origin is at distance `s`, and `rel` = d - s.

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

export type Carril = 0 | 1 | 2
/** Lane 1 is the middle one, at x 0. */
export const xCarril = (c: Carril) => (c - 1) * ANCHO_CARRIL
export const mover = (x: number, carril: Carril, dt: number) => {
  const falta = xCarril(carril) - x, paso = (ANCHO_CARRIL / CAMBIO) * dt
  return x + Math.max(-paso, Math.min(paso, falta))
}

/** Half the two lengths, a little forgiving. */
export const LARGO_CHOQUE = (LARGO_COCHE + TROCA.frente + TROCA.cola) / 2 - 0.35
export const ANCHO_CHOQUE = 1.9
export const choca = (rel: number, dx: number) => Math.abs(rel - CENTRO) < LARGO_CHOQUE && Math.abs(dx) < ANCHO_CHOQUE
export const alcanza = (rel: number, dx: number) => Math.abs(rel - CENTRO) < 2.9 && Math.abs(dx) < 1.6

export const PUNTOS = { moneda: 10, fresa: 50, alien: 100 }
export type Tipo = 'coche' | keyof typeof PUNTOS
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
 * free at that row. */
export function crearPista(semilla: number) {
  const r = azar(semilla), entero = (n: number) => Math.floor(r() * n)
  let fila = 0
  return (): Cosa[] => {
    const antes = fila
    // the first row leaves three seconds; later the slack over the least distance shrinks
    fila = antes ? antes + separacion(rapidez(antes + 40)) + r() * rapidez(antes) * Math.max(0.15, 0.8 - antes / 1500) : 55
    const libre = entero(3) as Carril
    const otros = ([0, 1, 2] as Carril[]).filter((c) => c !== libre)
    const coches = r() < Math.min(0.6, 0.15 + antes / 1500) ? otros : [otros[entero(2)]]
    const cosas: Cosa[] = coches.map((carril) => ({ d: fila, carril, tipo: 'coche', modelo: entero(3), color: entero(5) }))
    if (r() < 0.7) {
      const desde = Math.max(antes ? antes + LARGO_COCHE : 12, fila + 2 - (2 + entero(5)) * 3.2)
      for (let d = fila + 2; d >= desde; d -= 3.2) cosas.push({ d, carril: libre, tipo: 'moneda', modelo: 0, color: 0 })
      if (r() < 0.16) cosas[coches.length].tipo = r() < 0.7 ? 'fresa' : 'alien' // the line's far end
    }
    return cosas
  }
}
