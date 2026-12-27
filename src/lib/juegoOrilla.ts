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
/** The village by the road: small places (a shop beside a house, a chapel, a long house with its old pickup, a field with
 * cows) on a few slots, filled from a table of passes and a seed, so that one pass is not the next. On our side they stand
 * right behind the verge, where a phone sees them; the far side's stand behind its fence. `d` counts road metres in the
 * pattern, `e` metres past the white line, `vuelta` is the model's turn about its upright, `tono` its paint's cast, `lugar`
 * the place it belongs to. */
export interface Casa { modelo: string; lado: 1 | -1; d: number; e: number; vuelta: number; tono: number; lugar: string; escala?: number }
/** The models there are (public/juego/<nombre>.glb, one vertex-colour material, front +z, lit windows in the alpha): half
 * their width and depth, where their lamp or bright window is if they throw light, and up to what height their paint may
 * change (above it are roofs and rebar). A new one is a line here and a part of some place in `LUGARES`. */
export const EDIFICIOS: { nombre: string; medio: [number, number]; luz?: [number, number, number]; pinta?: number }[] = [
  { nombre: 'casa-a', medio: [2.8, 2.75], luz: [0.98, 1.53, 2.32], pinta: 99 },
  { nombre: 'casa-b', medio: [3.5, 2.55], luz: [0.22, 2.51, 2.23], pinta: 99 },
  { nombre: 'casa-c', medio: [2.35, 3.5], luz: [0, 2.5, 3.3], pinta: 99 },
  { nombre: 'casa-d', medio: [2.9, 2.5], luz: [-0.93, 4.2, 2.3], pinta: 3.1 },
  { nombre: 'casa-e', medio: [3.9, 2.75], luz: [0, 2.3, 2.6] },
  { nombre: 'tiendita', medio: [2.7, 2.7], luz: [0.41, 1.6, 2.2] },
  // a lamp over its door
  { nombre: 'capilla', medio: [2.1, 2.75], luz: [0, 2.9, 2.8] },
  { nombre: 'barda', medio: [4, 0.15] },
  { nombre: 'tinaco-torre', medio: [0.9, 0.96] },
  { nombre: 'poste', medio: [1.15, 0.45] },
  { nombre: 'milpa', medio: [3.1, 2.1] },
  { nombre: 'vacas', medio: [1.5, 1.3] },
  { nombre: 'troje', medio: [1.07, 2.46] },
  { nombre: 'aviso', medio: [0.8, 0.47] },
]
/** Half what a model covers, out from the road and along it, turned `vuelta`. */
export function huella(c: Pick<Casa, 'modelo' | 'vuelta' | 'escala'>) {
  const [x, z] = EDIFICIOS.find((m) => m.nombre === c.modelo)!.medio
  const cos = Math.abs(Math.cos(c.vuelta)), sen = Math.abs(Math.sin(c.vuelta))
  const k = c.escala ?? 1
  return { e: k * (cos * x + sen * z), d: k * (sen * x + cos * z) }
}
export const VUELTAS = 5
export const ALDEA = VUELTAS * PERIODO
/** Metres out of the near row on each side, and of what stands behind it. Ours is a fifth larger than life: a phone is
 * small. */
const CERCA = { '1': 7.4, '-1': 11.2 }, FONDO = 19, GRANDE = 1.2
/** Where places stand: two marks along the slice each. Ours are clear of the trailer, the cutting, the shop and the plaza. */
export const SITIOS: { lado: 1 | -1; marcas: [number, number] }[] = [
  { lado: 1, marcas: [14, 44] }, { lado: 1, marcas: [262, 292] },
  { lado: -1, marcas: [14, 40] }, { lado: -1, marcas: [130, 156] }, { lado: -1, marcas: [318, 338] },
]
/** A part of a place: at which mark, `dd` metres further along and `de` further out, behind or not. `mira` turns it from
 * facing the drivers (0) toward the road (a quarter turn). */
interface Pieza { modelo: string; marca: 0 | 1; fondo?: boolean; dd?: number; de?: number; mira?: number }
export const LUGARES: Record<string, Pieza[]> = {
  // a low thing stands before the tall one of its mark (a negative `dd`): behind it, the driver would never see it
  tienda: [
    // the painted wall faces the drivers, across the yard before the shop and the house beside it
    { modelo: 'barda', marca: 0, dd: -6.5, de: 0.6, mira: 0 }, { modelo: 'tiendita', marca: 0 }, { modelo: 'casa', marca: 0, dd: 11.5 },
    { modelo: 'casa', marca: 1, dd: 6 }, { modelo: 'tinaco-torre', marca: 1, fondo: true },
  ],
  capilla: [
    { modelo: 'casa', marca: 0 }, { modelo: 'capilla', marca: 1 },
    { modelo: 'casa', marca: 1, fondo: true, dd: -9 }, { modelo: 'casa', marca: 1, fondo: true, dd: 9 },
  ],
  larga: [
    { modelo: 'troje', marca: 0, dd: -9, de: -0.6 }, { modelo: 'casa-e', marca: 0 }, { modelo: 'casa', marca: 1 },
    { modelo: 'tinaco-torre', marca: 0, fondo: true },
  ],
  casas: [
    { modelo: 'casa', marca: 0 }, { modelo: 'casa', marca: 1 }, { modelo: 'casa', marca: 1, fondo: true, dd: 7 },
    { modelo: 'tinaco-torre', marca: 0, fondo: true },
  ],
  campo: [
    { modelo: 'vacas', marca: 0, dd: -8.5, de: -1 }, { modelo: 'milpa', marca: 0, de: 1 }, { modelo: 'casa', marca: 1 },
    { modelo: 'milpa', marca: 1, fondo: true, dd: 7 },
  ],
}
/** Each pass's places, slot by slot, ours and then the far side's (one of its three open): none is on a side two passes
 * running, the last and the first too. */
export const PASADAS: { der: string[]; izq: (string | null)[] }[] = [
  { der: ['tienda', 'capilla'], izq: [null, 'larga', 'casas'] },
  { der: ['larga', 'casas'], izq: ['campo', null, 'tienda'] },
  { der: ['campo', 'tienda'], izq: ['capilla', 'larga', null] },
  { der: ['capilla', 'larga'], izq: [null, 'casas', 'campo'] },
  { der: ['casas', 'campo'], izq: ['tienda', null, 'capilla'] },
]
/** The billboard, once a slice on our side, larger than life and close in so that a phone reads it, its legs `baja` model
 * metres shorter so that a wide screen's low top edge does not cut it, and what it shows: the one place to swap its art. The cover carries its own title; `recorte` is the square of it shown [left, top, side], in
 * parts of the whole. */
export const ESPECTACULAR = { d: 362, e: 5.6, vuelta: -0.2, escala: 1.25, baja: 1.2 }
export const ARTE = { portada: '/juego/portada.webp', recorte: [0.19, 0.03, 0.62], banda: ['MAFIA', 'TUMBADA'], aviso: 'YA DISPONIBLE' }
/** The line of power poles, on the far side's verge: metres out and apart. */
export const POSTES = { lado: -1 as const, e: 5, cada: 32, desde: 16 }
const DE_CASAS = ['casa-a', 'casa-b', 'casa-c', 'casa-d']

/** Every model of the pattern. The same every time it is asked: the chance is the seed's. */
export function poblado(): Casa[] {
  const r = azar(90001), entre = (a: number, b: number) => a + r() * (b - a)
  const casas: Casa[] = []
  let antes = ''
  for (let v = 0; v < VUELTAS; v++) {
    const nuestros = [...PASADAS[v].der], suyos = [...PASADAS[v].izq]
    for (const sitio of SITIOS) {
      const lugar = sitio.lado > 0 ? nuestros.shift() : suyos.shift()
      if (!lugar) continue
      for (const p of LUGARES[lugar]) {
        // never the same house as the one before
        const modelo = p.modelo === 'casa' ? (antes = DE_CASAS.filter((m) => m !== antes)[Math.floor(r() * (DE_CASAS.length - 1))]) : p.modelo
        const recto = modelo === 'barda'
        const mira = p.mira ?? (recto ? Math.PI / 2 : modelo === 'capilla' ? 0.55 : modelo === 'casa-e' ? 1.25 : modelo === 'milpa' ? Math.PI / 2
          : modelo === 'troje' || modelo === 'vacas' ? entre(0.3, 2.4) : p.fondo ? Math.PI / 2 - 0.45 : sitio.lado > 0 ? 0.6 : 0.8)
        casas.push({
          modelo, lado: sitio.lado, lugar,
          d: v * PERIODO + sitio.marcas[p.marca] + (p.dd ?? 0) + (recto ? 0 : entre(-0.8, 0.8)),
          e: (p.fondo ? FONDO : CERCA[sitio.lado]) + (p.de ?? 0) + (recto ? 0 : entre(0, 0.6)),
          vuelta: -sitio.lado * mira + (recto ? 0 : entre(-0.18, 0.18)),
          tono: Math.floor(r() * 5), escala: sitio.lado > 0 && !p.fondo && !recto ? GRANDE : 1,
        })
      }
    }
    for (let d = POSTES.desde; d < PERIODO; d += POSTES.cada) {
      casas.push({ modelo: 'poste', lado: POSTES.lado, d: v * PERIODO + d, e: POSTES.e, vuelta: 0, tono: 0, lugar: 'poste' })
    }
    // the board by the road, just before the tyre shop
    casas.push({ modelo: 'aviso', lado: 1, d: v * PERIODO + 228, e: 3.4, vuelta: -0.2, tono: 0, lugar: 'aviso' })
  }
  return casas
}

/** What grows round the village, changing with each pass: a mesquite or a bare tree and some low plants by each slot,
 * and a lone one here and there in the open. As `adornos`' pieces, `z` metres into the pattern. */
export function plantasAldea(): Adorno[] {
  const r = azar(424243), entre = (a: number, b: number) => a + r() * (b - a)
  const casas = poblado().map((c) => ({ ...c, h: huella(c) })), lista: Adorno[] = []
  const poner = (clase: Clase, lado: number, e: number, d: number, medio: number, alto: number) => {
    const x = equis(lado, e), sitio = modulo(d, ALDEA), aqui = modulo(sitio, PERIODO)
    // not through a house nor in front of one, not on a yard, not before the shop's front, and off the cutting's bank
    if (casas.some((c) => c.lado === lado && c.lugar !== 'poste' && Math.abs(c.d - sitio) < c.h.d + 1.5 && e < c.e + c.h.e + 1.5)) return
    if (lado > 0 && (enSolar(1, sitio) > 0.2 && e < 15 || tramoDe(aqui, 190, 200, 252, 262) > 0 && e < 15 || enCorte(1, sitio) > 0.05)) return
    lista.push({ clase, x, z: sitio, medio, largo: medio, alto, n: Math.floor(r() * 1e6) })
  }
  for (let v = 0; v < VUELTAS; v++) {
    for (const s of SITIOS) {
      const d = v * PERIODO + s.marcas[0]
      const alto = entre(4.2, 6.2)
      poner('arbol', s.lado, entre(24, 31), d + entre(-10, 36), alto * 0.55, alto)
      for (let k = 0; k < 7; k++) {
        const agave = r() < (s.lado < 0 ? 0.6 : 0.3)
        poner(agave ? 'agave' : 'arbusto', s.lado, entre(9, 27), d + entre(-12, 42), entre(0.6, 1.2), entre(0.8, 1.5))
      }
    }
    for (let k = 0; k < 5; k++) {
      const alto = entre(3.6, 5.4)
      poner('arbol', r() < 0.5 ? -1 : 1, entre(24, 36), v * PERIODO + entre(0, PERIODO), alto * 0.55, alto)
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
/** 1 on the level dirt yards of our near row and the billboard, 0 away from them. */
const PATIOS = [...SITIOS.filter((s) => s.lado > 0).flatMap((s) => s.marcas), ESPECTACULAR.d]
export const enSolar = (lado: number, d: number) =>
  lado > 0 ? Math.max(...PATIOS.map((p) => tramoDe(modulo(d, PERIODO), p - 18, p - 14, p + 19, p + 23))) : 0
/** The field's height before the slots are levelled. */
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

// each slot's land is flat, at one height, from just before its first mark to past its second
const SOLARES = SITIOS.map(({ lado, marcas: [a, b] }) => ({
  lado, medio: (a + b) / 2, largo: (b - a) / 2 + 13, e0: lado > 0 ? 15 : 6.8, y: (campo(lado, FONDO, a) + campo(lado, FONDO, b)) / 2,
}))
/** Ground height `e` metres out from the white line, `d` metres along the slice: the field, flat where places stand. */
export function altura(lado: number, e: number, d: number) {
  let y = campo(lado, e, d)
  if (e <= BORDE) return y
  for (const p of SOLARES) {
    if (p.lado !== lado) continue
    const fuera = Math.abs(modulo(d - p.medio + PERIODO / 2, PERIODO) - PERIODO / 2) - p.largo
    const f = (1 - paso(0, 7, fuera)) * paso(p.e0 - 1.2, p.e0, e) * (1 - paso(24, 31, e))
    y += (p.y - y) * f
  }
  return y * (1 - enSolar(lado, d) * (1 - paso(13.2, 15.5, e)))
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
  [[-1, 27, 24, 6, 5], [-1, 15, 80, 4.8, 3], [1, 22, 43, 5.2, 3]],
  // cutting: stands on top of the bank, cut against the sky; one by the houses across the road
  [[1, 14, 22, 5, 4], [1, 15, 78, 4.8, 3], [-1, 27, 47, 6, 3]],
  // the shop: a stand across the road from it
  [[-1, 15, 34, 5.2, 4]],
  // the last stretch: a stand by the houses past the shop and one tree alone on the right, stands on the left
  [[1, 27, 4, 6, 3], [1, 19, 66, 5, 1], [-1, 25, 16, 4.8, 3], [-1, 12, 68, 5.4, 3]],
]
const BAJOS: Clase[] = ['mata', 'arbusto', 'agave', 'roca']
const enSitio = (o: Adorno) => BAJOS.includes(o.clase) && o.x + o.medio > equis(1, PUESTO.e) - PUESTO.izq - 0.5
  && o.x - o.medio < equis(1, PUESTO.e) + PUESTO.der + 0.5 && Math.abs(o.z - PUESTO.d) < PUESTO.largo + o.largo + 0.5
let ocupado: { lado: number; x: number; d: number; e: number; largo: number }[] | undefined
/** Whether a plant or a stone would be on a yard or through a model of some pass. */
function bajoCasa(o: Adorno, d0: number) {
  if (!BAJOS.includes(o.clase) && o.clase !== 'arbol') return false
  const d = modulo(d0 + o.z, PERIODO), lado = o.x > MEDIANA.der ? 1 : -1
  // the yards keep their tufts and stones, so as not to read as bare flat ground; a bush would hide a front
  if (o.clase !== 'mata' && o.clase !== 'roca' && enSolar(lado, d) > 0.5 && fuera(o.x) < 13) return true
  ocupado ??= [...poblado(), { ...ESPECTACULAR, modelo: '', lado: 1, lugar: 'espectacular' }].filter((c) => c.lugar !== 'poste').map((c) => {
    const h = c.modelo ? huella(c) : { e: 4.1, d: 2.3 }
    return { lado: c.lado, x: equis(c.lado, c.e), d: c.d % PERIODO, e: h.e, largo: h.d }
  })
  const margen = o.clase === 'arbol' ? 1 : Math.min(o.medio, 1)
  return ocupado.some((c) => c.lado === lado && Math.abs(o.x - c.x) < c.e + margen && Math.abs(modulo(d - c.d + PERIODO / 2, PERIODO) - PERIODO / 2) < c.largo + margen)
}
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
      if (enPatio(lado, d) > 0.3 || enSolar(lado, d) > 0.3) continue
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
    // past the trailer, between two chevrons' places: in front of no building and not of the billboard
    poner('senal', 1, 4.1, 84, 0.25, 6.6, 0.25)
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
