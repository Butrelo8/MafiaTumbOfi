// The roadside's shapes: everything that stands in a tramo, merged into one mesh of unlit vertex colours (the night's light is
// painted into them), one of additive glows and one of painted signs. All of it is made here; nothing is downloaded.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, IcosahedronGeometry, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three'
import { CALZADA, TRAMO, type Adorno } from './juegoOrilla'

/** The signs' picture: `ROTULOS` rows of 512 x 96, and under them the kilometre board, 96 x 192 at its left. */
export const ROTULOS = [
  'LLANTERA EL PARCHE', 'ABARROTES LA GÜERA', 'PICADAS DOÑA LUCHA', 'COCOS FRÍOS', 'TALLER LOS COMPADRES', 'ANTOJITOS EL FARO',
]
export const ATLAS = { ancho: 512, alto: ROTULOS.length * 96 + 192 }
const uvDe = (x: number, y: number, w: number, h: number) => [x / ATLAS.ancho, 1 - (y + h) / ATLAS.alto, (x + w) / ATLAS.ancho, 1 - y / ATLAS.alto]

const LUZ_LUNA = new Vector3(-0.35, 0.8, 0.5).normalize()
const ICO = new IcosahedronGeometry(1, 1), CAJA = new BoxGeometry(1, 1, 1).toNonIndexed(), CILINDRO = new CylinderGeometry(1, 1, 1, 6, 1, true).toNonIndexed()
const LLANTA = new TorusGeometry(0.3, 0.13, 5, 10).toNonIndexed()

type V = [number, number, number]
const ruido = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
  return s - Math.floor(s)
}

class Malla {
  pos: number[] = []
  col: number[] = []
  uv: number[] = []
  geo(conUv = false) {
    if (!this.pos.length) return null
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3))
    if (conUv) g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2))
    return g
  }
}

const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3(), M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3()
const matriz = (p: V, s: V, giro: V = [0, 0, 0]) => new Matrix4().compose(P.set(...p), Q.setFromEuler(E.set(...giro)), S.set(...s))

/** Builds one tramo. `frente` is the camera's turn, for the glows. */
export function mallasTramo(lista: Adorno[], frente: Quaternion, indice: number) {
  const solido = new Malla(), luz = new Malla(), letrero = new Malla()
  const color = new Color()

  /** A triangle of the solid mesh, its colour times `k` (a number per corner). */
  const tri = (p: Vector3[], hex: number, k: number[]) => {
    color.setHex(hex)
    p.forEach((v, i) => {
      solido.pos.push(v.x, v.y, v.z)
      solido.col.push(color.r * k[i], color.g * k[i], color.b * k[i])
    })
  }
  /** A ready-made shape, lit by the moon; `degradado` darkens it toward its foot. */
  const forma = (g: BufferGeometry, m: Matrix4, hex: number, degradado?: [number, number], torcer = 0) => {
    const p = g.attributes.position
    for (let i = 0; i < p.count; i += 3) {
      const v = [a, b, c]
      v.forEach((q, j) => {
        q.fromBufferAttribute(p, i + j)
        // shared corners move together, since the noise is a function of the corner
        if (torcer) q.multiplyScalar(1 + (ruido(Math.round(q.x * 50), Math.round(q.y * 50), Math.round(q.z * 50) + torcer) - 0.5) * 0.55)
        q.applyMatrix4(m)
      })
      n.subVectors(c, b).cross(P.subVectors(a, b)).normalize()
      const sol = 0.55 + 0.7 * Math.max(0, n.dot(LUZ_LUNA))
      tri(v, hex, v.map((q) => sol * (degradado ? 0.45 + 0.55 * Math.min(1, Math.max(0, (q.y - degradado[0]) / degradado[1])) : 1)))
    }
  }
  const caja = (p: V, s: V, hex: number, giro?: V) => forma(CAJA, matriz(p, s, giro), hex)
  /** A flat four-cornered face, drawn from both sides by the material, at full colour. */
  const cara = (q: V[], hex: number, k = 1) => {
    const v = q.map((p) => new Vector3(...p))
    tri([v[0], v[1], v[2]], hex, [k, k, k])
    tri([v[0], v[2], v[3]], hex, [k, k, k])
  }
  const brillo = (p: V, ancho: number, alto: number, hex: number, fuerza: number, giro = frente) => {
    color.setHex(hex)
    M.compose(P.set(...p), giro, S.set(ancho, alto, 1))
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      a.set(u - 0.5, v - 0.5, 0).applyMatrix4(M)
      luz.pos.push(a.x, a.y, a.z)
      luz.uv.push(u, v)
      luz.col.push(color.r * fuerza, color.g * fuerza, color.b * fuerza)
    }
  }
  const PLANO = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0))
  const rotulo = (q: V[], [u0, v0, u1, v1]: number[]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      letrero.pos.push(...q[i])
      letrero.uv.push(i === 1 || i === 2 ? u1 : u0, i >= 2 ? v1 : v0)
      letrero.col.push(1, 1, 1)
    }
  }

  const bola = (p: V, r: V, hex: number, semilla: number, degradado?: [number, number]) => forma(ICO, matriz(p, r, [0, semilla, 0]), hex, degradado, semilla % 97 + 1)
  const hoja = (base: V, punta: V, ancho: number, hex: number, k0: number, k1: number) => {
    const lx = punta[2] - base[2], lz = base[0] - punta[0], l = Math.hypot(lx, lz) || 1
    tri([new Vector3(base[0] - (lx / l) * ancho, base[1], base[2] - (lz / l) * ancho), new Vector3(base[0] + (lx / l) * ancho, base[1], base[2] + (lz / l) * ancho), new Vector3(...punta)], hex, [k0, k0, k1])
  }
  const VERDES = [0x26331c, 0x2c3820, 0x1f2d1d, 0x33371f]

  // ---- the ground, from the gravel's edge out into the dark
  for (const lado of [-1, 1]) {
    const borde = lado > 0 ? CALZADA.der : CALZADA.izq
    const LEJOS = [0, 1.2, 4, 9, 15, 22, 30, 40, 52, 70, 95, 130, 175]
    for (let i = 0; i < LEJOS.length - 1; i++) {
      for (let z = 0; z < TRAMO; z += 6) {
        const x0 = borde + lado * LEJOS[i], x1 = borde + lado * LEJOS[i + 1]
        const esquina = (x: number, zz: number): V => [x, -0.012, -zz]
        const tono = (x: number, zz: number) => 0.75 + 0.6 * ruido(Math.round(x), (indice * TRAMO + zz) % (TRAMO * 8))
        const q = [esquina(x0, z), esquina(x1, z), esquina(x1, z + 6), esquina(x0, z + 6)].map((p) => new Vector3(...p))
        const k = [tono(x0, z), tono(x1, z), tono(x1, z + 6), tono(x0, z + 6)]
        const hex = i === 0 ? 0x2a281d : ruido(i, z, indice) > 0.6 && i > 3 ? 0x1c1f14 : 0x1d2616
        tri([q[0], q[1], q[2]], hex, [k[0], k[1], k[2]])
        tri([q[0], q[2], q[3]], hex, [k[0], k[2], k[3]])
      }
    }
  }

  for (const o of lista) {
    const { x, medio, alto } = o, z = -o.z, lado = x > 0 ? 1 : -1, s = o.n
    const r = (k: number) => ruido(s % 1000, k)
    const verde = VERDES[s % VERDES.length]
    switch (o.clase) {
      case 'arbusto': {
        // the sodium lamps, every 64 m on our side, warm what grows near them
        const tono = lado > 0 && x < 13 && Math.abs(((indice * TRAMO + o.z) % 64) - 32) < 9 ? 0x40351c : verde
        bola([x, alto * 0.42, z], [medio * 0.72, alto * 0.5, medio * 0.72], tono, s, [0, alto])
        for (let k = 0; k < 4; k++) {
          const t = k * 1.57 + r(k) * 1.2
          bola([x + Math.cos(t) * medio * 0.38, alto * (0.26 + 0.2 * r(k + 9)), z + Math.sin(t) * medio * 0.38], [medio * 0.45, alto * 0.34, medio * 0.45], tono, s + k + 1, [0, alto * 0.8])
        }
        break
      }
      case 'mata': {
        for (let k = 0; k < 5; k++) {
          const t = k * 1.26 + r(k) * 2
          hoja([x, 0, z], [x + Math.cos(t) * medio * 0.8, alto * (0.6 + 0.4 * r(k + 3)), z + Math.sin(t) * medio * 0.8], medio * 0.16, verde, 0.6, 1.5)
        }
        break
      }
      case 'arbol': {
        forma(CILINDRO, matriz([x, alto * 0.3, z], [0.16, alto * 0.6, 0.16]), 0x241c14)
        for (let k = 0; k < 6; k++) {
          const t = k * 1.05 + r(k), d = k ? medio * 0.42 : 0, t2 = k ? 0.48 : 0.66
          bola([x + Math.cos(t) * d, alto * (0.68 + 0.14 * r(k + 4)), z + Math.sin(t) * d], [medio * t2, alto * 0.22, medio * t2], verde, s + k, [alto * 0.45, alto * 0.55])
        }
        break
      }
      case 'palma': {
        const caida = (r(1) - 0.5) * 0.5
        for (let k = 0; k < 4; k++) forma(CILINDRO, matriz([x + caida * (k / 4) ** 2 * 2, alto * (0.125 + k * 0.25), z], [0.17 - k * 0.02, alto * 0.26, 0.17 - k * 0.02], [0, 0, -caida * k * 0.18]), k % 2 ? 0x342a1d : 0x2b2318)
        const tx = x + caida * 1.3, ty = alto
        for (let k = 0; k < 8; k++) {
          const t = k * 0.785 + r(k) * 0.4, l = medio * 0.82, dx = Math.cos(t), dz = Math.sin(t)
          const punto = (f: number): V => [tx + dx * l * f, ty + l * (0.55 * f - 0.8 * f * f), z + dz * l * f]
          for (let j = 0; j < 4; j++) {
            const p0 = punto(j / 4), p1 = punto((j + 1) / 4), w0 = 0.34 * (1 - j / 4) + 0.06, w1 = 0.34 * (1 - (j + 1) / 4)
            cara([[p0[0] - dz * w0, p0[1], p0[2] + dx * w0], [p1[0] - dz * w1, p1[1], p1[2] + dx * w1], [p1[0] + dz * w1, p1[1], p1[2] - dx * w1], [p0[0] + dz * w0, p0[1], p0[2] - dx * w0]], 0x2b3d20, 0.8 + 0.5 * r(k + j))
          }
        }
        break
      }
      case 'cana': {
        for (let k = 0; k < 7; k++) {
          const px = x + (r(k) - 0.5) * 0.7, pz = z + (r(k + 7) - 0.5) * 0.9, h = alto * (0.7 + 0.3 * r(k + 14))
          hoja([px, 0, pz], [px + (r(k + 21) - 0.5) * 0.6, h, pz + (r(k + 28) - 0.5) * 0.6], 0.07, k % 3 ? 0x35431d : 0x4a4a24, 0.35, 1.35)
        }
        break
      }
      case 'poste': {
        caja([x, 0.5, z], [0.11, 1, 0.11], 0x8d8a80)
        caja([x, 0.84, z + 0.01], [0.13, 0.17, 0.12], 0xf2c46c)
        break
      }
      case 'cerca': {
        for (let k = -2; k <= 1; k++) caja([x + (r(k + 3) - 0.5) * 0.06, alto / 2, z - k * 3], [0.12, alto, 0.12], 0x4d453a)
        for (const y of [0.55, 0.85, 1.1]) caja([x, y, z], [0.02, 0.02, 12], 0x55524a)
        break
      }
      case 'km': {
        caja([x, 0.5, z], [0.07, 1, 0.07], 0x77766d)
        rotulo([[x - 0.34, 0.95, z + 0.04], [x + 0.34, 0.95, z + 0.04], [x + 0.34, alto, z + 0.04], [x - 0.34, alto, z + 0.04]], uvDe(0, ROTULOS.length * 96, 96, 192))
        break
      }
    }
  }
  return { solido: solido.geo()!, luz: luz.geo(true), letrero: letrero.geo(true) }
}
