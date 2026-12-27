// Where things stand beside the game's road, with no three.js: the carriageways' extents (the road mesh and the placement read
// the same numbers), the roadside's pieces tramo by tramo, how the tramos wrap as the road goes by, and the cars coming the
// other way. x is across the road (0 is the live scene's origin), in the world that slides under the truck.

/** The truck's lanes are centred on 1.72, 3.495 apart. Each carriageway has three lanes, a shoulder and a strip of gravel. */
export const NUESTRA = { izq: -3.9, der: 8.3 }
/** The other carriageway is ours mirrored: x -> ESPEJO - x. */
export const ESPEJO = -9.6
export const CONTRARIA = { izq: ESPEJO - NUESTRA.der, der: ESPEJO - NUESTRA.izq }
export const MEDIANA = { izq: CONTRARIA.der, der: NUESTRA.izq }
/** Nothing stands between these two: both carriageways and the median. */
export const CALZADA = { izq: CONTRARIA.izq, der: NUESTRA.der }

export const TRAMO = 96
export const TRAMOS = 8
export const PERIODO = TRAMO * TRAMOS
/** A tramo this far behind the truck (its start) has wholly left the screen and goes to the far end. */
export const ATRAS = TRAMO + 30
const modulo = (a: number, n: number) => ((a % n) + n) % n
/** Metres ahead of the truck where tramo `i` starts, `camino` metres of road gone by. */
export const inicioTramo = (i: number, camino: number) => modulo(i * TRAMO - camino + ATRAS, PERIODO) - ATRAS

export type Variante = 'base' | 'a' | 'b' | 'c'
export type Clase = 'arbusto' | 'mata' | 'poste' | 'cerca' | 'km' | 'arbol' | 'palma' | 'cana'
  | 'tienda' | 'llantera' | 'puesto' | 'barda' | 'farol' | 'patio'
/** `medio` and `largo` are the half sizes of what it may cover, across the road and along it; `z` is from the tramo's start. */
export interface Adorno { clase: Clase; x: number; z: number; medio: number; largo: number; alto: number; n: number }

function azar(semilla: number) {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Which tramos of direction C are a village; B is all village. */
const PUEBLO_EN_C = new Set([1, 2, 5])
export const hayPueblo = (v: Variante, i: number) => v === 'b' || (v === 'c' && PUEBLO_EN_C.has(i))

/** The pieces of one tramo. `lejos` counts metres out from the edge of the gravel, so that nothing can be put on the road. */
export function adornos(variante: Variante, i: number): Adorno[] {
  const r = azar(1 + i * 7919), entre = (a: number, b: number) => a + r() * (b - a)
  const lista: Adorno[] = []
  const pueblo = hayPueblo(variante, i)
  for (const lado of [-1, 1]) {
    const borde = lado > 0 ? CALZADA.der : CALZADA.izq
    const poner = (clase: Clase, lejos: number, z: number, medio: number, alto: number, largo = medio) =>
      lista.push({ clase, x: borde + lado * (Math.max(lejos, medio + 0.15)), z, medio, largo, alto, n: Math.floor(r() * 1e6) })
    /** Scattered pieces: `n` of them between `a` and `b` metres out. */
    const regar = (clase: Clase, n: number, a: number, b: number, m0: number, m1: number, h0: number, h1: number) => {
      for (let k = 0; k < n; k++) {
        const medio = entre(m0, m1)
        poner(clase, entre(a, b), entre(0, TRAMO), medio, entre(h0, h1))
      }
    }
    for (let z = 6; z < TRAMO; z += 12) poner('poste', 0.5, z, 0.12, 1)
    if (pueblo) {
      // the yard the village stands on, and what stands on it, set back from the road
      poner('patio', 9, TRAMO / 2, 8.6, 0, TRAMO / 2)
      const casas: Clase[] = lado > 0 ? ['llantera', 'barda', 'puesto', 'tienda', 'barda'] : ['tienda', 'puesto', 'barda', 'tienda', 'llantera']
      casas.forEach((clase, k) => {
        const z = 9 + k * 19 + entre(-2, 2), medio = clase === 'barda' ? 1.6 : clase === 'puesto' ? 2 : 4
        const lejos = clase === 'puesto' ? entre(2.6, 3.4) : clase === 'barda' ? entre(5, 7) : entre(5.2, 6.8)
        poner(clase, lejos, z, medio, clase === 'barda' ? 2.2 : clase === 'puesto' ? 2.6 : entre(3.4, 4.4), clase === 'barda' ? 6 : 4)
      })
      for (let z = 18; z < TRAMO; z += 32) poner('farol', 1.8, z, 0.6, 5.5)
      regar('arbusto', 8, 1.4, 5, 0.4, 0.8, 0.5, 1)
      regar('arbusto', 16, 13, 30, 0.9, 2, 0.9, 1.8)
      regar('palma', 4, 13, 24, 1.8, 2.4, 5, 7.5)
      regar('arbol', 8, 16, 40, 2.2, 3.6, 4, 6.5)
    } else {
      for (let z = 0; z < TRAMO; z += 12) if ((z / 12 + i) % 7 !== 3) poner('cerca', 3.6, z + 6, 0.1, 1.2, 6)
      regar('mata', 70, 0.3, 3.3, 0.15, 0.4, 0.15, 0.45)
      regar('mata', 40, 4, 14, 0.25, 0.6, 0.3, 0.7)
      if (variante === 'base') {
        regar('arbusto', 30, 1, 16, 0.5, 1.5, 0.6, 1.4)
        regar('arbusto', 14, 16, 34, 1.2, 2.6, 1, 2.2)
        regar('arbol', 7, 18, 45, 2.2, 3.8, 4, 6.5)
      } else {
        // carretera: a verge, the fence, then fields of cane in rows, with palms and trees standing out of them
        regar('arbusto', 12, 0.8, 3, 0.35, 0.8, 0.4, 0.9)
        const campo = (i + (lado > 0 ? 0 : 1)) % 3 !== 2
        if (campo) {
          for (let lejos = 5; lejos < 24; lejos += 1.7) {
            for (let z = 1; z < TRAMO - 8; z += 1.5) poner('cana', lejos + entre(-0.3, 0.3), z + entre(-0.4, 0.4), 0.7, entre(2, 2.8))
          }
        } else {
          regar('arbusto', 40, 5, 26, 0.8, 2.2, 0.8, 1.9)
          regar('arbol', 7, 9, 28, 2.4, 3.8, 4.5, 7)
        }
        regar('palma', 3, 5, 12, 1.8, 2.6, 5.5, 8)
        regar('arbol', 10, 26, 50, 2.6, 4.2, 4, 7)
      }
    }
    if (lado > 0 && i % 2 === 0) poner('km', 1.4, 40, 0.35, 2.3, 0.1)
  }
  return lista
}

export const CARRILES_CONTRARIOS = [1.72 - 3.495, 1.72, 1.72 + 3.495].map((x) => ESPEJO - x)
/** One car comes the other way every `CADA` metres of closing distance: 7 to 14 seconds apart, from slow to fast. */
const CADA = 520
export const LEJOS_CONTRARIO = 230
/** The car coming the other way once `s` metres are driven, `rel` metres ahead; null between one and the next. */
export function contrario(s: number) {
  const ido = s * 2.4 + 300, vuelta = Math.floor(ido / CADA)
  const rel = LEJOS_CONTRARIO - (ido - vuelta * CADA)
  return rel < -16 ? null : { rel, x: CARRILES_CONTRARIOS[(vuelta * 2) % 3] }
}
