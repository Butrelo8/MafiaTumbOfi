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
    const a = x - ANCHO_ISLA / 2, b = x + ANCHO_ISLA / 2, alto = 0.24
    // concrete with a yellow kerb, and a pointed nose striped black and yellow
    bloque(a, b, 0, alto, -1.2, -LARGO, 0x8a6c1e, 0x6e561a, 0x45433e)
    for (const lado of [a, b - 0.1]) cara([[lado, alto + 0.005, -1.2], [lado + 0.1, alto + 0.005, -1.2], [lado + 0.1, alto + 0.005, -LARGO], [lado, alto + 0.005, -LARGO]], 0x8a6c1e)
    for (let k = 0; k < 4; k++) {
      const z = -k * 0.3, ancho = (j: number) => (ANCHO_ISLA / 2) * (0.35 + 0.65 * (j / 4))
      const m = (w: number) => x + w * ancho(k), n = (w: number) => x + w * ancho(k + 1)
      cara([[m(-1), alto, z], [m(1), alto, z], [n(1), alto, z - 0.3], [n(-1), alto, z - 0.3]], k % 2 ? 0x17150f : 0xc99a22)
      if (!k) cara([[m(-1), 0, z], [m(1), 0, z], [m(1), alto, z], [m(-1), alto, z]], 0x9b7a20)
    }
  }
  // two red columns on the outer islands
  for (const x of [ISLAS[0], ISLAS[3] + 0.2]) bloque(x - 0.18, x + 0.18, 0.2, TECHO.bajo, -6.8, -7.2, 0x7e2a22, 0x56201c, 0x56201c)
  // the roof: fascia toward the driver with a red band, its underside lit
  const { izq, der, bajo, alto, z0, z1 } = TECHO
  bloque(izq, der, bajo, alto, z0, z1, 0x6c6a64, 0x45443f, 0x4a4238)
  cara([[izq, bajo + 0.18, z0 + 0.01], [der, bajo + 0.18, z0 + 0.01], [der, bajo + 0.46, z0 + 0.01], [izq, bajo + 0.46, z0 + 0.01]], 0x8c2c22)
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
