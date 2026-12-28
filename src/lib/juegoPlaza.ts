// The toll plaza's shapes made in code: the islands, the canopy and its lamps. Where it stands is in juegoOrilla.ts, the
// stretch kept free round it in juegoPatrones.ts; the booth and the barrier arm come from the model (scripts/juego/props.ts).
import { BufferAttribute, BufferGeometry, Color } from 'three'
import { xCarril } from './juegoPatrones'
import { ANCHO_ISLA, GALIBO, ISLAS, PLAZA } from './juegoOrilla'

// ---- shapes. x as above; y up; z from 0 at the islands' near end to -(hasta - desde) at the far one.
const LARGO = PLAZA.hasta - PLAZA.desde
/** The canopy: where it ends across the road, its underside and how deep along the road it runs. It clears the camera and
 * stops in the median. */
export const TECHO = { izq: -4.6, der: 8, bajo: GALIBO, alto: GALIBO + 1.1, z0: -3, z1: -11 }

// ---- the booth and the barrier arm, taken out of caseta.glb: one mesh whose parts stand well apart (its slab and roof span
// more than a lane and are not used). Model metres: x across, y up, the booth's main window toward +z.
type Caja = { x: [number, number]; y: [number, number] }
const DE_CASETA: Caja = { x: [0.24, 2.3], y: [0.12, 2.75] }, DE_POSTE: Caja = { x: [-0.42, 0.24], y: [0.27, 1.7] }, DE_BRAZO: Caja = { x: [-3.7, -0.24], y: [0.85, 1.65] }
/** The islands' height. */
const alto0 = 0.24
/** Where the booth and the arm's post stand along the islands, z as in the shapes above. */
export const CASETA_Z = -8.9, POSTE_Z = -3.4
/** The arm's hinge over the island, how long it is and how far it lifts, radians. */
export const BRAZO = { y: 1.13, largo: 3, arriba: 1.45 }

/** The triangles of `g` whose three corners fall in the box. */
function recorte(g: BufferGeometry, { x, y }: Caja) {
  const plana = g.index ? g.toNonIndexed() : g, p = plana.attributes.position
  const dentro: number[] = []
  for (let i = 0; i < p.count; i += 3) {
    const tres = [i, i + 1, i + 2]
    // a face lying wholly at the foot of the box is the slab's
    if (tres.every((j) => p.getX(j) > x[0] && p.getX(j) < x[1] && p.getY(j) > y[0] && p.getY(j) < y[1]) && tres.some((j) => p.getY(j) > y[0] + 0.3)) dentro.push(...tres)
  }
  const out = new BufferGeometry()
  for (const [nombre, a] of Object.entries(plana.attributes)) {
    const datos = new Float32Array(dentro.length * a.itemSize)
    dentro.forEach((i, k) => { for (let c = 0; c < a.itemSize; c++) datos[k * a.itemSize + c] = a.getComponent(i, c) })
    out.setAttribute(nombre, new BufferAttribute(datos, a.itemSize))
  }
  return out
}

/** `caseta`: the booth turned so its window faces the lane to its right and squeezed to the island's width, with the arm's
 * post ahead of it, x 0 on the island's middle. `brazo`: the arm lying toward +x from its hinge at the origin. */
export function partesCaseta(g: BufferGeometry) {
  const casa = recorte(g, DE_CASETA)
  casa.computeBoundingBox()
  const b = casa.boundingBox!
  casa.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).rotateY(Math.PI / 2)
  casa.scale((ANCHO_ISLA - 0.05) / (b.max.z - b.min.z), 1, 1).translate(0, alto0, 0)
  const poste = recorte(g, DE_POSTE)
  poste.computeBoundingBox()
  const q = poste.boundingBox!
  poste.translate(-(q.min.x + q.max.x) / 2, alto0 - q.min.y, -(q.min.z + q.max.z) / 2 + POSTE_Z - CASETA_Z)
  const brazo = recorte(g, DE_BRAZO)
  brazo.computeBoundingBox()
  const r = brazo.boundingBox!
  brazo.translate(-r.max.x, -(r.min.y + r.max.y) / 2, -(r.min.z + r.max.z) / 2).rotateY(Math.PI).scale(BRAZO.largo / (r.max.x - r.min.x), 1, 1)
  return { caseta: unir(casa, poste), brazo }
}

function unir(a: BufferGeometry, b: BufferGeometry) {
  const g = new BufferGeometry()
  for (const [nombre, x] of Object.entries(a.attributes)) {
    const y = b.attributes[nombre], datos = new Float32Array(x.array.length + y.array.length)
    datos.set(x.array as Float32Array)
    datos.set(y.array as Float32Array, x.array.length)
    g.setAttribute(nombre, new BufferAttribute(datos, x.itemSize))
  }
  return g
}

export function plazaGeo() {
  const pos: number[] = [], col: number[] = []
  const c = new Color()
  type V = [number, number, number]
  const cara = (q: V[], hex: number, k = 1) => {
    c.setHex(hex)
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(...q[i])
      col.push(c.r * k, c.g * k, c.b * k)
    }
  }
  /** The faces of a block the camera can see: near side, both flanks, top and, for what hangs above it, the underside. */
  const bloque = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, frente: number, lado: number, tapa: number) => {
    cara([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], frente)
    for (const x of [x0, x1]) cara([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], lado)
    cara([[x0, y0 > 5 ? y0 : y1, z0], [x1, y0 > 5 ? y0 : y1, z0], [x1, y0 > 5 ? y0 : y1, z1], [x0, y0 > 5 ? y0 : y1, z1]], tapa)
  }
  for (const x of ISLAS) {
    const a = x - ANCHO_ISLA / 2, b = x + ANCHO_ISLA / 2
    // concrete with a yellow kerb, and a pointed nose striped black and yellow
    bloque(a, b, 0, alto0, -1.2, -LARGO, 0x8a6c1e, 0x6e561a, 0x45433e)
    // the top poured in slabs, each its own shade, a dark joint between them
    for (let k = 0, z = -1.2; z > -LARGO + 0.01; k++, z -= 1.6) {
      const fin = Math.max(-LARGO, z - 1.52), tono = [0x4d4a43, 0x3b3933, 0x55514a, 0x423d34][(k * 3 + Math.round(x + 9)) % 4]
      cara([[a + 0.1, alto0 + 0.008, z], [b - 0.1, alto0 + 0.008, z], [b - 0.1, alto0 + 0.008, fin], [a + 0.1, alto0 + 0.008, fin]], tono)
      cara([[a + 0.1, alto0 + 0.008, fin], [b - 0.1, alto0 + 0.008, fin], [b - 0.1, alto0 + 0.008, Math.max(-LARGO, z - 1.6)], [a + 0.1, alto0 + 0.008, Math.max(-LARGO, z - 1.6)]], 0x1d1b17)
    }
    for (const lado of [a, b - 0.1]) cara([[lado, alto0 + 0.005, -1.2], [lado + 0.1, alto0 + 0.005, -1.2], [lado + 0.1, alto0 + 0.005, -LARGO], [lado, alto0 + 0.005, -LARGO]], 0x8a6c1e)
    for (let k = 0; k < 4; k++) {
      const z = -k * 0.3, ancho = (j: number) => (ANCHO_ISLA / 2) * (0.35 + 0.65 * (j / 4))
      const m = (w: number) => x + w * ancho(k), n = (w: number) => x + w * ancho(k + 1)
      cara([[m(-1), alto0, z], [m(1), alto0, z], [n(1), alto0, z - 0.3], [n(-1), alto0, z - 0.3]], k % 2 ? 0x17150f : 0xc99a22)
      if (!k) cara([[m(-1), 0, z], [m(1), 0, z], [m(1), alto0, z], [m(-1), alto0, z]], 0x9b7a20)
    }
  }
  // the model's booth has no top and thin gaps in its walls: a dark core inside each and a flat roof over it
  for (const x of ISLAS.slice(0, 3)) {
    const z = CASETA_Z
    bloque(x - 0.34, x + 0.34, alto0, 2.5, z + 0.8, z - 0.8, 0x4a463c, 0x3c3930, 0x3c3930)
    // white with a red edge, a tar patch and the cooler's box on it
    bloque(x - 0.46, x + 0.46, 2.55, 2.75, z + 1.05, z - 1.05, 0x8c2c22, 0x6b231c, 0x9d978a)
    cara([[x - 0.36, 2.756, z + 0.9], [x + 0.36, 2.756, z + 0.9], [x + 0.36, 2.756, z - 0.9], [x - 0.36, 2.756, z - 0.9]], 0x6e695e)
    cara([[x - 0.3, 2.76, z + 0.75], [x + 0.08, 2.76, z + 0.6], [x + 0.2, 2.76, z + 0.05], [x - 0.24, 2.76, z + 0.2]], 0x423f38)
    bloque(x - 0.2, x + 0.22, 2.75, 3.02, z - 0.25, z - 0.75, 0xb9b4a6, 0x8a857a, 0x77736a)
  }
  // two red columns on the outer islands
  for (const x of [ISLAS[0], ISLAS[3] + 0.2]) bloque(x - 0.12, x + 0.12, 0.2, TECHO.bajo, -6.9, -7.1, 0x7e2a22, 0x56201c, 0x56201c)
  // the roof: fascia toward the driver with a red band, its underside lit
  const { izq, der, bajo, alto, z0, z1 } = TECHO
  bloque(izq, der, bajo, alto, z0, z1, 0x6c6a64, 0x45443f, 0x4a4238)
  cara([[izq, bajo + 0.18, z0 + 0.01], [der, bajo + 0.18, z0 + 0.01], [der, bajo + 0.46, z0 + 0.01], [izq, bajo + 0.46, z0 + 0.01]], 0x8c2c22)
  // seen from below as the truck goes under: steel beams across, a purlin over each island
  const viga = (x0: number, x1: number, za: number, zb: number, alto: number, hex: number) =>
    cara([[x0, alto, za], [x1, alto, za], [x1, alto, zb], [x0, alto, zb]], hex)
  for (let z = z0 - 0.15; z > z1 + 0.4; z -= 1.2) viga(izq, der, z, z - 0.28, bajo - 0.005, 0x26221d)
  for (const x of ISLAS) viga(x - 0.1, x + 0.1, z0, z1, bajo - 0.008, 0x342f28)
  for (let carril = 0; carril < 3; carril++) {
    const x = 1.72 + xCarril(carril as 0 | 1 | 2)
    // two lamps a lane under the roof, and the lane's green light on the fascia
    for (const z of [z0 - 1.4, z1 + 1.4]) cara([[x - 0.7, bajo - 0.012, z], [x + 0.7, bajo - 0.012, z], [x + 0.7, bajo - 0.012, z - 0.6], [x - 0.7, bajo - 0.012, z - 0.6]], 0xffe2ad)
    cara([[x - 0.55, bajo + 0.02, z0 + 0.02], [x + 0.55, bajo + 0.02, z0 + 0.02], [x + 0.55, bajo + 0.15, z0 + 0.02], [x - 0.55, bajo + 0.15, z0 + 0.02]], 0xfff0cf)
    cara([[x - 0.24, bajo + 0.58, z0 + 0.02], [x + 0.24, bajo + 0.58, z0 + 0.02], [x + 0.24, bajo + 0.98, z0 + 0.02], [x - 0.24, bajo + 0.98, z0 + 0.02]], 0x35d465)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  return g
}
