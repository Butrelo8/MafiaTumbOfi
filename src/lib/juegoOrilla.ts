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
/** The road goes by this much faster than the cars close in, so that they read as driving, slowly. */
export const FACTOR_CAMINO = 1.25
/** The taco trailer, behind the guardrail over the pasture: its place (`e` metres out, `d` road metres) and how far it is
 * turned toward the road. `izq`, `der` and `largo` are the room it takes, so turned, from its centre: toward the road, away
 * from it and each way along it, its table and stools included (tacos.glb). */
export const PUESTO = { e: 4.1, d: 72, giro: -0.3, izq: 1.75, der: 2.45, largo: 2.4 }
/** The tyre shop, on its dirt apron: its middle `e` metres out and `d` road metres into the slice, its front turned toward
 * the drivers coming up, and the room it takes each way from the middle, so turned (llantera.glb). */
export const TALLER = { e: 10, d: 240, giro: -0.6, radio: 6.7 }
/** The village beyond the fence: loose groups of two or three buildings with open land between them, filled from a seed
 * for `VUELTAS` slices before it comes round again, so that one pass is not the next. `d` counts road metres in that
 * pattern, `e` metres past the white line, `giro` turns a house from facing the road and the drivers coming up, `tono`
 * is its paint's cast. `aviso` is the shop's board. */
export interface Casa { modelo: string; lado: 1 | -1; d: number; e: number; giro: number; tono: number }
/** The buildings there are (public/juego/<nombre>.glb, one vertex-colour material, front +z, lit windows in the alpha),
 * how far each reaches from its middle, and where its lamp or bright window is, in its metres, if it throws light. A new one
 * is a line here; it must fit a plot (`ALCANCE_CASA`). */
export const EDIFICIOS: { nombre: string; alcance: number; luz?: [number, number, number] }[] = [
  { nombre: 'casa-a', alcance: 3, luz: [0.98, 1.53, 2.32] }, { nombre: 'casa-b', alcance: 3.6, luz: [0.22, 2.51, 2.23] },
  { nombre: 'casa-c', alcance: 3.5 },
]
/** How far a house may reach from its middle, every way. */
export const ALCANCE_CASA = 4
export const VUELTAS = 5
export const ALDEA = VUELTAS * PERIODO
/** The level plots, by group, `d` metres along the slice and `e` out: the ground repeats every slice, so a plot can hold a
 * house one time round and be open the next. The two sides are laid out each their own way. */
export const GRUPOS_CASA: { lado: 1 | -1; lugares: [d: number, e: number][] }[] = [
  { lado: -1, lugares: [[14, 13.5], [32, 19]] },
  { lado: 1, lugares: [[40, 13.5], [54, 21]] },
  { lado: -1, lugares: [[130, 13], [143, 21], [156, 13]] },
  // beside the tyre shop: never empty
  { lado: 1, lugares: [[266, 14], [280, 22]] },
  { lado: -1, lugares: [[326, 13], [341, 21]] },
]
const JUNTO_AL_TALLER = 3
const SOLAR = GRUPOS_CASA.flatMap((g) => g.lugares.map(([d, e]) => ({ lado: g.lado, d, e })))

/** Every building and board of the pattern. The same every time it is asked: the chance is the seed's. */
export function poblado(): Casa[] {
  const r = azar(90001), entre = (a: number, b: number) => a + r() * (b - a)
  const casas: Casa[] = []
  // which groups stand on each pass: at least three, never the same as the pass before (the last meets the first)
  const llenos: string[] = []
  while (llenos.length < VUELTAS) {
    const cuales = GRUPOS_CASA.map((_, k) => (k === JUNTO_AL_TALLER || r() < 0.7 ? '1' : '0')).join('')
    if (cuales.split('1').length > 3 && cuales !== llenos.at(-1) && (llenos.length < VUELTAS - 1 || cuales !== llenos[0])) llenos.push(cuales)
  }
  let antes = ''
  for (let v = 0; v < VUELTAS; v++) {
    GRUPOS_CASA.forEach((g, k) => {
      if (llenos[v][k] === '0') return
      // a group of three may stand short of one
      const salta = g.lugares.length > 2 && r() < 0.5 ? Math.floor(r() * 3) : -1
      g.lugares.forEach(([d, e], n) => {
        if (n === salta) return
        // never the same building as the one next to it
        const otros = EDIFICIOS.filter((x) => x.nombre !== antes && x.alcance <= ALCANCE_CASA)
        antes = otros[Math.floor(r() * otros.length)].nombre
        casas.push({ modelo: antes, lado: g.lado, d: v * PERIODO + d + entre(-2, 2), e: e + entre(0, 1.5), giro: entre(-0.5, 0.5), tono: Math.floor(r() * 5) })
      })
    })
    // the board by the road, just before the tyre shop
    casas.push({ modelo: 'aviso', lado: 1, d: v * PERIODO + 228, e: 3.4, giro: -0.2, tono: 0 })
  }
  return casas
}

/** What grows round the village, changing with each pass: a mesquite or a bare tree and some low plants by each group,
 * and a lone one here and there in the open. As `adornos`' pieces, `z` metres into the pattern. */
export function plantasAldea(): Adorno[] {
  const r = azar(424243), entre = (a: number, b: number) => a + r() * (b - a)
  const casas = poblado(), lista: Adorno[] = []
  const poner = (clase: Clase, lado: number, e: number, d: number, medio: number, alto: number) => {
    const x = equis(lado, e), sitio = modulo(d, ALDEA)
    // not through a house, not before the shop's front, and off the cutting's bank
    if (casas.some((c) => c.lado === lado && Math.abs(equis(lado, c.e) - x) < ALCANCE_CASA + 1 && Math.abs(c.d - sitio) < ALCANCE_CASA + 1)) return
    if (lado > 0 && (tramoDe(modulo(sitio, PERIODO), 190, 200, 252, 262) > 0 || enCorte(1, sitio) > 0.05)) return
    lista.push({ clase, x, z: sitio, medio, largo: medio, alto, n: Math.floor(r() * 1e6) })
  }
  for (let v = 0; v < VUELTAS; v++) {
    for (const g of GRUPOS_CASA) {
      const d = v * PERIODO + g.lugares[0][0]
      const alto = entre(4.2, 6.2)
      poner('arbol', g.lado, entre(14, 27), d + entre(-9, 24), alto * 0.55, alto)
      for (let k = 0; k < 5; k++) {
        const agave = r() < (g.lado < 0 ? 0.6 : 0.3)
        poner(agave ? 'agave' : 'arbusto', g.lado, entre(10, 24), d + entre(-10, 36), entre(0.6, 1.2), entre(0.8, 1.5))
      }
    }
    for (let k = 0; k < 5; k++) {
      const alto = entre(3.6, 5.4)
      poner('arbol', r() < 0.5 ? -1 : 1, entre(19, 36), v * PERIODO + entre(0, PERIODO), alto * 0.55, alto)
    }
  }
  return lista
}
/** The toll plaza's islands, in road metres of the slice (tramo 3). They stand on the lane lines and both edges, x as the
 * road is painted (0 is the live scene's origin). */
export const PLAZA = { desde: 324, hasta: 338 }
export const ISLAS = [-3.52, -0.03, 3.47, BLANCA]
export const ANCHO_ISLA = 0.9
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
/** 1 on the trailer's level pad, 0 away from it. */
export const enPuesto = (lado: number, d: number) => (lado > 0 ? tramoDe(modulo(d, PERIODO), PUESTO.d - 9, PUESTO.d - 4, PUESTO.d + 4, PUESTO.d + 9) : 0)
const PERFIL: [number, number][] = [[BORDE, 0], [2, -0.05], [3.1, -0.6], [4.1, -0.6], [7, 0.45]]
/** How deep in the cutting and on the shop's level apron, 0 to 1. */
export const enCorte = (lado: number, d: number) => (lado > 0 ? tramoDe(modulo(d, PERIODO), 98, 128, 164, 194) : 0)
export const enPatio = (lado: number, d: number) => (lado > 0 ? tramoDe(modulo(d, PERIODO), 198, 214, 266, 284) : 0)

/** 1 in the dry wash that crosses the far side's plain, 0 away from it. */
export const enArroyo = (lado: number, d: number) => (lado < 0 ? tramoDe(modulo(d, PERIODO), 190, 199, 204, 213) : 0)
/** The field's height before the plots are levelled. */
function campo(lado: number, e: number, d: number) {
  if (e <= BORDE) return 0
  let y = PERFIL[PERFIL.length - 1][1]
  for (let k = 1; k < PERFIL.length; k++) {
    const [e0, y0] = PERFIL[k - 1], [e1, y1] = PERFIL[k]
    if (e <= e1) { y = y0 + (y1 - y0) * ((e - e0) / (e1 - e0)); break }
  }
  // the field rolls; every term repeats with the slice
  const t = (2 * Math.PI * d) / PERIODO
  const onda = lado > 0 ? 1.2 * Math.sin(2 * t + e * 0.11) + 0.75 * Math.sin(5 * t - e * 0.07 + 1)
    : 0.55 * Math.sin(t + e * 0.05 + 2.4) + 0.35 * Math.sin(3 * t - e * 0.09)
  y += onda * paso(7, 18, e) + Math.max(0, e - 30) * 0.018
  // the far side's low flat-topped rises, and its dry wash
  if (lado < 0) {
    const m = modulo(d, PERIODO)
    y += (4.6 * tramoDe(m, 44, 76, 96, 122) + 3.2 * tramoDe(m, 226, 252, 286, 318)) * paso(24, 38, e) - 1.1 * enArroyo(lado, d) * paso(8, 12, e)
  }
  const corte = enCorte(lado, d) * paso(3.8, 9, e)
  if (corte > 0) y += (6.4 + onda * 0.45 - y) * corte
  return y * (1 - enPatio(lado, d) * (1 - paso(24, 34, e))) * (1 - enPuesto(lado, d) * (1 - paso(6, 7, e)))
}

// the plots of one group (same side, close along the road) share one height, so that no step runs between them
const PLANOS = GRUPOS_CASA.flatMap((g) => {
  const y = g.lugares.reduce((n, [d, e]) => n + campo(g.lado, e, d), 0) / g.lugares.length
  return g.lugares.map(([d, e]) => ({ lado: g.lado, d, e, y }))
})
/** Ground height `e` metres out from the white line, `d` metres along the slice: the field, level on each house's plot. */
export function altura(lado: number, e: number, d: number) {
  const y = campo(lado, e, d)
  let mas = 0, suma = 0, alto = 0
  for (const p of PLANOS) {
    if (p.lado !== lado) continue
    const lejos = Math.abs(modulo(d - p.d + PERIODO / 2, PERIODO) - PERIODO / 2)
    // never as far in as the bank by the road
    const f = (1 - paso(7, 13, lejos)) * (1 - paso(5.5, 11, Math.abs(e - p.e))) * paso(7, 8.4, e)
    if (!f) continue
    // a plot's own flat outweighs the skirts of its neighbours
    const w = f / (1.001 - f)
    mas = Math.max(mas, f)
    suma += w
    alto += w * p.y
  }
  return mas ? y + (alto / suma - y) * mas : y
}

export type Clase = 'mata' | 'arbusto' | 'agave' | 'roca' | 'poste' | 'riel' | 'tope' | 'chevron' | 'senal' | 'km' | 'cerca' | 'arbol' | 'monte' | 'puente'
/** The overpass clears the camera (9.6 m up in escena.ts), so its deck always draws above the road and the truck. */
export const GALIBO = 10.6
/** The guardrail runs along our right shoulder over the pasture, from the last metres of the slice before it. */
export const conRiel = (d: number) => modulo(d, PERIODO) < TRAMO || modulo(d, PERIODO) >= PERIODO - 32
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
 * Each stand is one low thorn tree with patches of scrub around it; between stands on a side lies open field. */
export const GRUPOS: [number, number, number, number, number][][] = [
  // pasture: low on the right but for a stand by its houses, two stands on the left
  [[-1, 14, 24, 5.6, 5], [-1, 15, 80, 4.8, 3], [1, 22, 43, 5.2, 3]],
  // cutting: stands on top of the bank, cut against the sky; one by the houses across the road
  [[1, 14, 22, 5, 4], [1, 15, 78, 4.8, 3], [-1, 11, 47, 5.4, 3]],
  // the shop: a stand across the road from it
  [[-1, 15, 34, 5.2, 4]],
  // the last stretch: a stand by the houses past the shop and one tree alone on the right, stands on the left
  [[1, 17, 4, 5.4, 3], [1, 19, 66, 5, 1], [-1, 25, 16, 4.8, 3], [-1, 12, 68, 5.4, 3]],
]
const BAJOS: Clase[] = ['mata', 'arbusto', 'agave', 'roca']
const enSitio = (o: Adorno) => BAJOS.includes(o.clase) && o.x + o.medio > equis(1, PUESTO.e) - PUESTO.izq - 0.5
  && o.x - o.medio < equis(1, PUESTO.e) + PUESTO.der + 0.5 && Math.abs(o.z - PUESTO.d) < PUESTO.largo + o.largo + 0.5
// a house stands up to 1.5 m further out than its plot's mark and 2 m up or down the road
const bajoCasa = (o: Adorno, d0: number) => (BAJOS.includes(o.clase) || o.clase === 'arbol') && PLANOS.some((p) =>
  Math.abs(o.x - equis(p.lado, p.e + 0.75)) < ALCANCE_CASA + 0.75 + (o.clase === 'arbol' ? 0 : Math.min(o.medio, 1))
  && Math.abs(modulo(d0 + o.z - p.d + PERIODO / 2, PERIODO) - PERIODO / 2) < ALCANCE_CASA + 2 + (o.clase === 'arbol' ? 0 : Math.min(o.largo, 1)))
/** The pieces of one tramo. */
export function adornos(i: number): Adorno[] {
  const r = azar(1 + i * 7919), entre = (a: number, b: number) => a + r() * (b - a)
  const lista: Adorno[] = []
  const poner = (clase: Clase, lado: number, e: number, z: number, medio: number, alto: number, largo = medio) =>
    lista.push({ clase, x: equis(lado, Math.max(e, BORDE + medio + 0.05)), z, medio, largo, alto, n: Math.floor(r() * 1e6) })
  const d0 = i * TRAMO

  for (const lado of [-1, 1]) {
    for (let z = 6; z < TRAMO; z += 12) if (lado < 0 || !conRiel(d0 + z)) poner('poste', lado, 1.75, z, 0.12, 1)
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
    // and a low, nearly continuous cover of short tufts
    for (let k = 0; k < 170; k++) {
      const z = entre(0, TRAMO), e = entre(7.4, 30)
      if (enPatio(lado, d0 + z) < 0.3 && !(enCorte(lado, d0 + z) > 0.3 && e < 11)) poner('mata', lado, e, z, entre(0.4, 0.8), entre(0.14, 0.32))
    }
    // low scrub in small clumps near the road, bare ground between them
    for (let k = 0; k < (lado > 0 ? 7 : 4); k++) {
      const z0 = (k + entre(0.2, 0.8)) * (TRAMO / (lado > 0 ? 7 : 4)), e0 = entre(8.4, 17)
      for (let j = 0; j < 7; j++) {
        const z = Math.min(TRAMO, Math.max(0, z0 + entre(-3, 3))), e = e0 + entre(-1.8, 1.8), d = d0 + z
        if (enPatio(lado, d) > 0.3 || (enCorte(lado, d) > 0.3 && e < 11)) continue
        if (j === 6 || (lado < 0 && j % 2)) poner('agave', lado, e, z, entre(0.6, 1), entre(0.7, 1.1))
        else poner('arbusto', lado, e, z, entre(0.6, 1.25), entre(0.7, 1.6))
      }
    }
    if (lado < 0) {
      // stones in the wash and loose on the plain
      for (let k = 0; k < 26; k++) {
        const z = entre(0, TRAMO), en = enArroyo(lado, d0 + z) > 0.5
        const e = en ? entre(9, 30) : entre(12, 34), radio = en ? entre(0.2, 0.7) : entre(0.12, 0.45)
        poner('roca', lado, e, z, radio, radio)
      }
      // a field of agave planted in rows, along the open stretch of the pasture
      if (i === PRADERA) for (let z = 46; z <= 92; z += 4.2) for (let e = 10.5; e <= 23; e += 3.1) if (Math.hypot(e - 15, z - 80) > 6) poner('agave', lado, e, z, 0.75, 1)
    }
    // the uneven treeline far out
    poner('monte', lado, 50, TRAMO / 2, 4, 6, TRAMO / 2)
    poner('monte', lado, 84, TRAMO / 2, 4, 9, TRAMO / 2)
  }
  for (const [lado, e, z, alto, n] of GRUPOS[i]) {
    poner('arbol', lado, e, z, alto * 0.55, alto)
    // the rest of the stand: patches of thorn scrub round it, never a scatter
    for (let k = 1; k < n; k++) {
      const vuelta = (k / (n - 1)) * 2 * Math.PI + entre(-0.4, 0.4)
      const ec = e + Math.cos(vuelta) * entre(2.5, 4.5), zc = z + Math.sin(vuelta) * entre(4, 8)
      for (let j = 0; j < 4; j++) poner(j === 3 && k % 2 ? 'agave' : 'arbusto', lado, ec + entre(-1.6, 1.6), zc + entre(-2, 2), entre(0.6, 1.2), entre(0.8, 1.6))
    }
  }
  if (i === PRADERA) {
    poner('km', 1, 2.3, 56, 0.35, 2.3, 0.1)
    poner('senal', 1, 4.1, 30, 0.25, 6.6, 0.25)
  }
  // the guardrail, 4 m a piece
  for (let z = 2; z < TRAMO; z += 4) if (conRiel(d0 + z)) poner('riel', 1, 1.75, z, 0.1, 0.8, 2)
  // a narrow black and yellow marker at each end of it
  if (i === TRAMOS - 1) poner('tope', 1, 1.75, TRAMO - 32, 0.13, 1.2, 0.05)
  if (i === PRADERA) poner('tope', 1, 1.75, TRAMO, 0.13, 1.2, 0.05)
  // chevrons where the hill cut begins
  for (let d = 80; d <= 128; d += 8) if (d >= d0 && d < d0 + TRAMO) poner('chevron', 1, 3, d - d0, 0.45, 2, 0.1)
  if (i === CORTE) {
    // the cut's face: three strata of broken ledges, each outcrop a few overlapping rocks with fragments at its foot,
    // bare earth between them
    for (const [base, sube] of [[5, 0.022], [6.5, -0.016], [8.1, 0.012]]) {
      for (let z = entre(12, 17); z < 92; z += entre(7.5, 11)) {
        const e = base + sube * (z - 50), n = 5 + Math.floor(entre(0, 4))
        for (let k = 0; k < n; k++) {
          const r = entre(0.4, 0.95), zz = z + entre(-2.2, 2.2)
          if (enCorte(1, d0 + zz) > 0.4) poner('roca', 1, e + entre(-0.3, 0.3), zz, r * 1.5, r, r * 1.9)
        }
        for (let k = 0; k < 4; k++) {
          const zz = z + entre(-2.4, 2.4)
          if (enCorte(1, d0 + zz) > 0.4) poner('roca', 1, e - entre(0.55, 1.15), zz, 0.45, entre(0.1, 0.26))
        }
      }
    }
    // loose stones at the foot of the cut
    for (let k = 0; k < 50; k++) {
      const z = entre(14, 90)
      if (enCorte(1, d0 + z) > 0.3) poner('roca', 1, entre(2.1, 4.6), z, 0.5, entre(0.08, 0.32))
    }
    for (let k = 0; k < 70; k++) {
      const z = entre(8, 94), e = entre(8.8, 13.5), que = k % 7
      if (enCorte(1, d0 + z) < 0.4) continue
      if (que === 0) poner('agave', 1, e, z, entre(0.6, 1), entre(0.7, 1.1))
      else if (que < 4) poner('arbusto', 1, e, z, entre(0.6, 1.2), entre(0.7, 1.4))
      else poner('mata', 1, e, z, entre(0.4, 0.7), entre(0.5, 1))
    }
  }
  // the overpass, anchored at its right pier, over the cutting: the last tramo holds the toll plaza
  if (i === CORTE) poner('puente', 1, 2.4, 54, 0.7, GALIBO, 3)
  // nothing grows where the taco trailer is parked or a house may stand (taken out at the end, so that all else stays
  // where it was)
  return lista.filter((o) => !(i === PRADERA && enSitio(o)) && !bajoCasa(o, d0))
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
