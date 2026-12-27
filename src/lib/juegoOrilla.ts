// The land beside the game's road, with no three.js: the carriageways' extents (the road mesh and the placement read the
// same numbers), the shape of the ground, what stands on it in each tramo, how the tramos wrap as the road goes by, and the
// cars coming the other way. x is across the road (0 is the live scene's origin), in the world that slides under the truck.

/** The truck's lanes are centred on 1.72, 3.495 apart. Each carriageway has three lanes, a shoulder and a strip of gravel. */
export const NUESTRA = { izq: -3.9, der: 8.3 }
/** The other carriageway is ours mirrored: x -> ESPEJO - x. */
export const ESPEJO = -9.6
export const CONTRARIA = { izq: ESPEJO - NUESTRA.der, der: ESPEJO - NUESTRA.izq }
export const MEDIANA = { izq: CONTRARIA.der, der: NUESTRA.izq }
/** Nothing stands between these two: both carriageways and the median. */
export const CALZADA = { izq: CONTRARIA.izq, der: NUESTRA.der }
/** The outer white line of each carriageway: the land is measured outward from it. */
export const BLANCA = 6.96
/** Metres from a white line to where the road mesh ends and the land begins. */
export const BORDE = NUESTRA.der - BLANCA
/** x of the point `e` metres out from the white line on `lado` (1 right, -1 left), and back. */
export const equis = (lado: number, e: number) => (lado > 0 ? BLANCA + e : ESPEJO - BLANCA - e)
export const fuera = (x: number) => (x > MEDIANA.der ? x - BLANCA : ESPEJO - BLANCA - x)

/** The slice: open pasture, a wooded cutting, the tyre shop, and a last stretch still to be a toll plaza. */
export const PRADERA = 0, CORTE = 1, LLANTERA = 2
export const TRAMO = 96
export const TRAMOS = 4
export const PERIODO = TRAMO * TRAMOS
/** A tramo this far behind the truck (its start) has wholly left the screen and goes to the far end. */
export const ATRAS = TRAMO + 30
const modulo = (a: number, n: number) => ((a % n) + n) % n
/** Metres ahead of the truck where tramo `i` starts, `camino` metres of road gone by. */
export const inicioTramo = (i: number, camino: number) => modulo(i * TRAMO - camino + ATRAS, PERIODO) - ATRAS

export const paso = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** 1 between `b` and `c`, 0 before `a` and after `d`. */
const tramoDe = (v: number, a: number, b: number, c: number, d: number) => paso(a, b, v) * (1 - paso(c, d, v))
const PERFIL: [number, number][] = [[BORDE, 0], [2, -0.05], [3.1, -0.6], [4.1, -0.6], [7, 0.45]]
/** How deep in the cutting and on the shop's level apron, 0 to 1. */
export const enCorte = (lado: number, d: number) => (lado > 0 ? tramoDe(modulo(d, PERIODO), 98, 128, 164, 194) : 0)
export const enPatio = (lado: number, d: number) => (lado > 0 ? tramoDe(modulo(d, PERIODO), 198, 214, 266, 284) : 0)

/** Ground height `e` metres out from the white line, `d` metres along the slice. */
export function altura(lado: number, e: number, d: number) {
  if (e <= BORDE) return 0
  let y = PERFIL[PERFIL.length - 1][1]
  for (let k = 1; k < PERFIL.length; k++) {
    const [e0, y0] = PERFIL[k - 1], [e1, y1] = PERFIL[k]
    if (e <= e1) { y = y0 + (y1 - y0) * ((e - e0) / (e1 - e0)); break }
  }
  // the field rolls; every term repeats with the slice
  const t = (2 * Math.PI * d) / PERIODO, f = lado > 0 ? 0 : 2.4
  const onda = 1.2 * Math.sin(2 * t + e * 0.11 + f) + 0.75 * Math.sin(5 * t - e * 0.07 + 1 + f)
  y += onda * paso(7, 18, e) + Math.max(0, e - 30) * 0.018
  const corte = enCorte(lado, d) * paso(3.8, 9, e)
  if (corte > 0) y += (6.4 + onda * 0.45 - y) * corte
  return y * (1 - enPatio(lado, d) * (1 - paso(24, 34, e)))
}

export type Clase = 'mata' | 'arbusto' | 'poste' | 'cerca' | 'km' | 'arbol' | 'monte' | 'llantera' | 'aviso'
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

/** Where the trees stand: [side, metres out from the white line, metres into the tramo, the tall one's height, how many].
 * Each stand is one tall tree with lower ones around it; between stands on a side lies open field. */
export const GRUPOS: [number, number, number, number, number][][] = [
  // pasture: low on the right, two stands on the left
  [[-1, 14, 24, 10, 5], [-1, 15, 80, 7.5, 3]],
  // cutting: stands on top of the bank, cut against the sky
  [[1, 14, 22, 8.5, 4], [1, 15, 78, 9, 3]],
  // the shop: a stand across the road from it, one far behind it
  [[-1, 15, 34, 10, 4], [1, 33, 66, 9, 3]],
  // the last stretch: one tree alone on the right, a stand on the left
  [[1, 19, 66, 9, 1], [-1, 25, 16, 8, 3]],
]
/** The pieces of one tramo. */
export function adornos(i: number): Adorno[] {
  const r = azar(1 + i * 7919), entre = (a: number, b: number) => a + r() * (b - a)
  const lista: Adorno[] = []
  const poner = (clase: Clase, lado: number, e: number, z: number, medio: number, alto: number, largo = medio) =>
    lista.push({ clase, x: equis(lado, Math.max(e, BORDE + medio + 0.05)), z, medio, largo, alto, n: Math.floor(r() * 1e6) })
  const d0 = i * TRAMO

  for (const lado of [-1, 1]) {
    for (let z = 6; z < TRAMO; z += 12) poner('poste', lado, 1.75, z, 0.12, 1)
    // the fence: on top of the bank in the cutting, none across the shop's apron
    for (let z = 0; z < TRAMO; z += 3) {
      const d = d0 + z + 1.5
      if (enPatio(lado, d) > 0.3) continue
      const e = 7 + 3.2 * paso(0.15, 0.6, enCorte(lado, d))
      poner('cerca', lado, e, z + 1.5, 0.1, 1.15, 1.5)
    }
    // long grass in ribbons along the ditch and the bank, thinner into the field
    for (let k = 0; k < 14; k++) {
      const z0 = entre(0, TRAMO - 9), e0 = entre(2.3, 6)
      for (let j = 0; j < 14; j++) {
        const z = z0 + j * 0.65, e = e0 + entre(-0.45, 0.45)
        if (enPatio(lado, d0 + z) < 0.3) poner('mata', lado, e, z, 0.32, entre(0.25, 0.6))
      }
    }
    for (let k = 0; k < 60; k++) {
      const z = entre(0, TRAMO), e = entre(8, 26)
      if (enPatio(lado, d0 + z) < 0.3) poner('mata', lado, e, z, entre(0.3, 0.6), entre(0.3, 0.75))
    }
    // the uneven treeline far out
    poner('monte', lado, 50, TRAMO / 2, 4, 6, TRAMO / 2)
    poner('monte', lado, 84, TRAMO / 2, 4, 9, TRAMO / 2)
  }
  for (const [lado, e, z, alto, n] of GRUPOS[i]) {
    poner('arbol', lado, e, z, alto * 0.55, alto)
    // the others round it, lower, and a few bushes at their foot: never a scatter
    for (let k = 1; k < n; k++) {
      const vuelta = (k / (n - 1)) * 2 * Math.PI + entre(-0.4, 0.4), h = alto * entre(0.5, 0.75)
      poner('arbol', lado, e + Math.cos(vuelta) * entre(3, 6), z + Math.sin(vuelta) * entre(6, 11), h * 0.55, h)
    }
    for (let k = 0; k < n * 2; k++) poner('arbusto', lado, e + entre(-6, 6), z + entre(-11, 11), entre(0.6, 1.3), entre(0.7, 1.4))
  }
  if (i === LLANTERA) {
    poner('llantera', 1, 16.5, 48, 5.6, 3.8, 6)
    poner('aviso', 1, 3.4, 36, 0.8, 2.6, 0.8)
  }
  if (i === PRADERA) poner('km', 1, 2.3, 40, 0.35, 2.3, 0.1)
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
