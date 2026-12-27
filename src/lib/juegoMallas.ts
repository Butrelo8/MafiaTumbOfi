// The roadside's shapes: each tramo's ground and everything standing on it, merged into one mesh of unlit vertex colours (the
// night's light is painted into them) and one of painted surfaces. All made here; nothing downloaded. Trees and the tyre shop
// are plain grey boxes of their size until their models exist.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Euler, IcosahedronGeometry, Matrix4, Quaternion, Vector3 } from 'three'
import { altura, BORDE, enCorte, enPatio, equis, fuera, PERIODO, TRAMO, type Adorno } from './juegoOrilla'

const SOL = new Vector3(-0.45, 0.75, 0.5).normalize()
const ICO = new IcosahedronGeometry(1, 1), CAJA = new BoxGeometry(1, 1, 1).toNonIndexed()
/** Stand-in for what is not modelled yet. */
const HUECO = 0x4c4c52

type V = [number, number, number]
/** Smooth noise over the field, repeating with the slice: broad patches without edges. */
function manchas(e: number, d: number, lado: number) {
  const u = e / 11, v = (((d % PERIODO) + PERIODO) % PERIODO) / 12, i = Math.floor(u), j = Math.floor(v), n = PERIODO / 12
  const s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j)
  const en = (x: number, y: number) => ruido(x, y % n, lado)
  return (en(i, j) * (1 - a) + en(i + 1, j) * a) * (1 - b) + (en(i, j + 1) * (1 - a) + en(i + 1, j + 1) * a) * b
}
/** The ground's colour in the strip around `zona` metres out, at the corner `e` out and `d` along. */
function suelo(lado: number, zona: number, d: number, e: number) {
  const c = new Color(zona < 2 ? 0x38321f : zona < 2.6 ? 0x1f2a18 : zona < 4.1 ? 0x10180f : 0x27321a)
  if (zona >= 7) c.setHex(0x151f12).lerp(new Color(0x2b2e1a), Math.min(1, Math.max(0, manchas(e, d, lado) * 1.8 - 0.4)))
  const corte = Math.min(1, enCorte(lado, d) * 2)
  // the cut's red earth and its green lip
  if (zona > 3.8 && zona < 9) c.lerp(new Color(0x5a2c1c).multiplyScalar(0.7 + 0.5 * ruido(Math.round(d / 2), e)), corte)
  if (zona >= 9 && zona < 11) c.lerp(new Color(0x2f4220), corte)
  // the shop's dirt apron
  if (zona < 24) c.lerp(new Color(0x2e261b), enPatio(lado, d) * (zona < 2 ? 0.4 : 1))
  return c
}
export const ruido = (a: number, b: number, c = 0) => {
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

const vec = (p: V) => new Vector3(...p)
const matriz = (p: V, s: V, giro: V = [0, 0, 0]) => new Matrix4().compose(vec(p), new Quaternion().setFromEuler(new Euler(...giro)), vec(s))
/** The metres out where the ground mesh changes slope or colour. */
const CORTES = [BORDE, 2, 2.55, 3.1, 4.1, 5, 6, 7, 8, 9, 11, 14, 18, 23, 28, 34, 44, 58, 76, 100, 135, 180]
const PASO_Z = 4

/** Builds one tramo. `gris` paints every face the same grey, for judging shape. */
export function mallasTramo(indice: number, lista: Adorno[], gris = false) {
  const solido = new Malla(), letrero = new Malla()
  const color = new Color()
  const d0 = indice * TRAMO

  /** A triangle of the solid mesh, its colour (one, or one per corner) times `k` (a number per corner). */
  const tri = (p: Vector3[], hex: number | Color[], k: number[]) => {
    const porEsquina = Array.isArray(hex) && !gris ? hex : null
    color.setHex(gris || Array.isArray(hex) ? 0x8c8c8c : hex)
    if (gris) {
      const n = new Vector3().subVectors(p[2], p[1]).cross(new Vector3().subVectors(p[0], p[1])).normalize()
      if (n.y < 0) n.negate()
      k = [0.2 + 0.9 * Math.max(0, n.dot(SOL))]
    }
    p.forEach((v, i) => {
      const f = k[gris ? 0 : i], c = porEsquina?.[i] ?? color
      solido.pos.push(v.x, v.y, v.z)
      solido.col.push(c.r * f, c.g * f, c.b * f)
    })
  }
  /** A ready-made shape, lit by the moon; `degradado` darkens it toward its foot; `torcer` roughens it. */
  const forma = (g: BufferGeometry, m: Matrix4, hex: number, degradado?: [number, number], torcer = 0) => {
    const p = g.attributes.position
    for (let i = 0; i < p.count; i += 3) {
      const v = [0, 1, 2].map((j) => {
        const q = new Vector3().fromBufferAttribute(p, i + j)
        // shared corners move together, since the noise is a function of the corner
        if (torcer) q.multiplyScalar(1 + (ruido(Math.round(q.x * 50), Math.round(q.y * 50), Math.round(q.z * 50) + torcer) - 0.5) * 0.7)
        return q.applyMatrix4(m)
      })
      const n = new Vector3().subVectors(v[2], v[1]).cross(new Vector3().subVectors(v[0], v[1])).normalize()
      const sol = 0.55 + 0.7 * Math.max(0, n.dot(SOL))
      tri(v, hex, v.map((q) => sol * (degradado ? 0.45 + 0.55 * Math.min(1, Math.max(0, (q.y - degradado[0]) / degradado[1])) : 1)))
    }
  }
  const cara = (q: V[], hex: number, k: number | number[] = 1) => {
    const v = q.map(vec), f = typeof k === 'number' ? [k, k, k, k] : k
    tri([v[0], v[1], v[2]], hex, [f[0], f[1], f[2]])
    tri([v[0], v[2], v[3]], hex, [f[0], f[2], f[3]])
  }
  /** The kilometre board: its corners bottom left, bottom right, top right, top left, the whole picture on it. */
  const tablero = (q: V[]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      letrero.pos.push(...q[i])
      letrero.uv.push(i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0)
      letrero.col.push(0.75, 0.75, 0.75)
    }
  }

  // ---- the ground: strips from the road's edge to the dark, their heights and colours a function of where they are
  for (const lado of [-1, 1]) {
    for (let i = 0; i < CORTES.length - 1; i++) {
      for (let z = 0; z < TRAMO; z += PASO_Z) {
        const esquina = (e: number, zz: number) => {
          const d = d0 + zz
          // the gravel's outer edge is broken, the same for the strips on both its sides
          const ee = e === CORTES[1] ? e + (ruido(d % PERIODO, lado) - 0.5) * 0.7 : e
          return { p: new Vector3(equis(lado, ee), altura(lado, ee, d), -zz), e: ee, d }
        }
        const q = [esquina(CORTES[i], z), esquina(CORTES[i + 1], z), esquina(CORTES[i + 1], z + PASO_Z), esquina(CORTES[i], z + PASO_Z)]
        const e = (CORTES[i] + CORTES[i + 1]) / 2
        const tonos = q.map((v) => suelo(lado, e, v.d, v.e))
        const k = q.map(({ p, e, d }) => {
          // relief from the slope along the profile and along the road
          const dy = (altura(lado, e + 0.6, d) - altura(lado, e - 0.6, d)) / 1.2, dz = (altura(lado, e, d + 1.5) - altura(lado, e, d - 1.5)) / 3
          const nx = -lado * dy, nz = dz, l = Math.hypot(nx, 1, nz)
          let f = 0.55 + 0.65 * Math.max(0, (nx * SOL.x + SOL.y + nz * SOL.z) / l)
          f *= 0.82 + 0.36 * ruido(Math.round(p.x * 2), d % PERIODO)
          return f
        })
        tri([q[0].p, q[1].p, q[2].p], [tonos[0], tonos[1], tonos[2]], [k[0], k[1], k[2]])
        tri([q[0].p, q[2].p, q[3].p], [tonos[0], tonos[2], tonos[3]], [k[0], k[2], k[3]])
      }
    }
  }

  const bola = (p: V, r: V, hex: number, semilla: number, degradado?: [number, number]) => forma(ICO, matriz(p, r, [0, semilla, 0]), hex, degradado, (semilla % 97) + 1)
  /** A leaf or blade: a thin triangle from `base` to `punta`. */
  const hoja = (base: V, punta: V, ancho: number, hex: number, k0: number, k1: number) => {
    const lx = punta[2] - base[2], lz = base[0] - punta[0], l = Math.hypot(lx, lz) || 1
    tri([vec([base[0] - (lx / l) * ancho, base[1], base[2] - (lz / l) * ancho]), vec([base[0] + (lx / l) * ancho, base[1], base[2] + (lz / l) * ancho]), vec(punta)], hex, [k0, k0, k1])
  }
  const VERDES = [0x24331b, 0x2b381e, 0x1d2d1c, 0x2f341c]

  for (const o of lista) {
    const { x, medio, alto } = o, z = -o.z, s = o.n, d = d0 + o.z, lado = x > 0 ? 1 : -1, e = fuera(x)
    const y = altura(lado, e, d)
    const r = (k: number) => ruido(s % 1000, k)
    const verde = VERDES[s % VERDES.length]
    switch (o.clase) {
      case 'mata': {
        for (let k = 0; k < 6; k++) {
          const t = k * 1.05 + r(k) * 2
          hoja([x, y - 0.05, z], [x + Math.cos(t) * medio * 0.9, y + alto * (0.55 + 0.45 * r(k + 3)), z + Math.sin(t) * medio * 0.9], medio * 0.13, verde, 0.6, 1.7)
        }
        break
      }
      case 'arbusto': {
        for (let k = 0; k < 3; k++) {
          const t = k * 2.1 + r(k) * 1.2
          bola([x + Math.cos(t) * medio * 0.3, y + alto * (0.3 + 0.2 * r(k + 9)), z + Math.sin(t) * medio * 0.3], [medio * 0.5, alto * 0.4, medio * 0.5], verde, s + k, [y, alto * 0.8])
        }
        for (let k = 0; k < 12; k++) {
          const t = k * 0.52 + r(k), h = y + alto * (0.3 + 0.55 * r(k + 20))
          hoja([x + Math.cos(t) * medio * 0.45, h, z + Math.sin(t) * medio * 0.45], [x + Math.cos(t) * medio * 0.95, h + alto * 0.25 * (r(k + 30) - 0.2), z + Math.sin(t) * medio * 0.95], 0.1, verde, 1, 1.6)
        }
        break
      }
      // not modelled yet: a trunk and a crown, as boxes
      case 'arbol': {
        caja([x, y + alto * 0.25, z], [alto * 0.09, alto * 0.5 + 0.3, alto * 0.09], HUECO)
        caja([x, y + alto * 0.72, z], [medio * 1.7, alto * 0.52, medio * 1.7], HUECO)
        break
      }
      case 'monte': {
        // a ragged wall of crowns with gaps, its profile a function of the distance along the slice
        const perfil = (zz: number) => {
          const dd = (d0 + zz) % PERIODO, t = (2 * Math.PI * dd) / PERIODO
          const hueco = Math.sin(7 * t + e) + 0.6 * Math.sin(13 * t + lado)
          return hueco < -0.75 ? 0.15 : alto * (0.45 + 0.3 * Math.abs(Math.sin(31 * t + e)) + 0.35 * ruido(dd, e, lado))
        }
        for (let zz = 0; zz < TRAMO; zz += 2) {
          const x0 = x + Math.sin((d0 + zz) * 0.19635) * 2.5, x1 = x + Math.sin((d0 + zz + 2) * 0.19635) * 2.5
          const y0 = altura(lado, fuera(x0), d0 + zz) - 0.5, y1 = altura(lado, fuera(x1), d0 + zz + 2) - 0.5
          cara([[x0, y0, -zz], [x1, y1, -zz - 2], [x1, y1 + perfil(zz + 2), -zz - 2], [x0, y0 + perfil(zz), -zz]], 0x192526, 0.95)
        }
        break
      }
      case 'poste': {
        caja([x, y + 0.5, z], [0.11, 1, 0.11], 0x8d8a80)
        caja([x, y + 0.84, z + 0.01], [0.13, 0.17, 0.12], 0xf2c46c)
        break
      }
      case 'cerca': {
        caja([x, y + alto / 2 - 0.1, z + 1.5], [0.12, alto + 0.2, 0.12], 0x5a5043)
        const xf = equis(lado, e + (7 + 3.2 * Math.min(1, Math.max(0, (enCorte(lado, d + 3) - 0.15) / 0.45)) - e)), yf = altura(lado, fuera(xf), d + 1.5)
        const y0 = altura(lado, e, d - 1.5)
        for (const h of [0.55, 0.85, 1.08]) cara([[x, y0 + h, z + 1.5], [xf, yf + h, z - 1.5], [xf, yf + h + 0.03, z - 1.5], [x, y0 + h + 0.03, z + 1.5]], 0x66625a)
        break
      }
      case 'km': {
        caja([x, y + 0.5, z], [0.07, 1, 0.07], 0x77766d)
        tablero([[x - 0.34, y + 0.95, z + 0.04], [x + 0.34, y + 0.95, z + 0.04], [x + 0.34, y + alto, z + 0.04], [x - 0.34, y + alto, z + 0.04]])
        break
      }
      // the tyre shop's mark by the road: a post and a board
      case 'aviso': {
        caja([x, y + 0.9, z], [0.12, 1.8, 0.12], HUECO)
        caja([x, y + 2.15, z], [1.6, 0.8, 0.12], HUECO)
        break
      }
      // the shop, 9 m across, 4 m deep and 3.6 m tall, its front turned toward the drivers coming up, and its awning
      case 'llantera': {
        const giro: V = [0, (-48 * Math.PI) / 180, 0], sobre = (a: number, c: number): [number, number] => [x + a * Math.cos(giro[1]) + c * Math.sin(giro[1]), z - a * Math.sin(giro[1]) + c * Math.cos(giro[1])]
        const [cx, cz] = sobre(0, 0), [tx, tz] = sobre(-0.9, 3.1)
        caja([cx, y + 1.8, cz], [9, 3.6, 4], HUECO, giro)
        caja([tx, y + 2.75, tz], [7.8, 0.2, 2.3], 0x74747a, giro)
        for (const a of [-4.6, 2.8]) {
          const [px, pz] = sobre(a, 4.1)
          caja([px, y + 1.35, pz], [0.14, 2.7, 0.14], 0x74747a, giro)
        }
        break
      }
    }
  }

  function caja(p: V, s: V, hex: number, giro?: V) { forma(CAJA, matriz(p, s, giro), hex) }

  return { solido: solido.geo()!, letrero: letrero.geo(true) }
}
