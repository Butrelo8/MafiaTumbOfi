// The roadside's shapes: each tramo's ground and everything standing on it, merged into one mesh of unlit vertex colours (the
// night's light is painted into them) and one of painted surfaces. All made here; nothing downloaded. The tyre shop is a
// plain grey box of its size until its model exists.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Euler, IcosahedronGeometry, Matrix4, Quaternion, Vector3 } from 'three'
import { altura, BORDE, CALZADA, enCorte, enPatio, enPuesto, equis, ESPEJO, fuera, GALIBO, paso, PERIODO, TRAMO, type Adorno } from './juegoOrilla'

const SOL = new Vector3(-0.45, 0.75, 0.5).normalize()
const ICO = new IcosahedronGeometry(1, 1), CAJA = new BoxGeometry(1, 1, 1).toNonIndexed()
/** Stand-in for what is not modelled yet. */
const HUECO = 0x4c4c52

type V = [number, number, number]
/** Three round, ragged lumps of foliage. */
const FOLLAJE = [0, 1, 2].map((v) => {
  const g = new IcosahedronGeometry(1, 0), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const q = new Vector3().fromBufferAttribute(p, i)
    q.multiplyScalar(0.65 + 0.75 * ruido(Math.round(q.x * 10), Math.round(q.y * 10), Math.round(q.z * 10) + 51 + v * 13))
    p.setXYZ(i, q.x, q.y, q.z)
  }
  return g
})
/** Three angular rocks: flat bottoms, chipped tops. */
const PIEDRAS = [0, 1, 2].map((v) => {
  const g = new IcosahedronGeometry(1, 0), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const q = new Vector3().fromBufferAttribute(p, i)
    // a corner shared by several faces moves the same way in each
    q.multiplyScalar(0.68 + 0.62 * ruido(Math.round(q.x * 10), Math.round(q.y * 10), Math.round(q.z * 10) + v * 17))
    p.setXYZ(i, q.x, Math.max(-0.35, Math.min(0.72, q.y)), q.z)
  }
  return g
})
/** Smooth noise over the field, repeating with the slice: broad patches without edges. */
function manchas(e: number, d: number, lado: number) {
  const u = e / 11, v = (((d % PERIODO) + PERIODO) % PERIODO) / 12, i = Math.floor(u), j = Math.floor(v), n = PERIODO / 12
  const s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j)
  const en = (x: number, y: number) => ruido(x, y % n, lado)
  return (en(i, j) * (1 - a) + en(i + 1, j) * a) * (1 - b) + (en(i, j + 1) * (1 - a) + en(i + 1, j + 1) * a) * b
}
/** The ground's colour in the strip around `zona` metres out, at the corner `e` out and `d` along. */
function suelo(lado: number, zona: number, d: number, e: number) {
  // dry country, darker than the lanes' markings and close to the asphalt: straw, dusty olive and bare earth
  const c = new Color(zona < 2 ? 0x38321f : zona < 2.6 ? 0x33321f : zona < 4.1 ? 0x202218 : 0x222219)
  const mancha = (a: number, b: number) => Math.min(1, Math.max(0, a * b - (b - 1) / 2))
  // uneven patches, about half straw, a third dusty olive, the rest bare earth (the noise's sixth and half are these cuts)
  if (zona >= 7) {
    const n = manchas(e * 1.6 + 11, d * 2, lado)
    c.setHex(0x231c14).lerp(new Color(0x1b2015), paso(0.26, 0.32, n)).lerp(new Color(0x2a2415), paso(0.475, 0.535, n))
  }
  // bare earth in long streaks on the bank
  if (zona > 3.8 && zona < 11) c.lerp(new Color(0x33281d), Math.min(1, Math.max(0, manchas(e * 8 + 40, d, lado) * 5 - 2.6)))
  const corte = Math.min(1, enCorte(lado, d) * 2)
  // the cut's earth and its scrubby lip
  if (zona > 3.8 && zona < 9) c.lerp(new Color(0x3f3023).multiplyScalar(0.8 + 0.35 * ruido(Math.round(d / 2), e)), corte)
  if (zona >= 9 && zona < 11) c.lerp(new Color(0x312e1f), corte)
  // the shop's dirt apron
  if (zona < 24) c.lerp(new Color(0x2e261b), enPatio(lado, d) * (zona < 2 ? 0.4 : 1))
  // the dirt the taco trailer is parked on
  if (zona < 7) c.lerp(new Color(0x3a2d1d), enPuesto(lado, d))
  return c
}
export function ruido(a: number, b: number, c = 0) {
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
  let sombra: BufferGeometry | null = null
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
  /** A painted board: its corners bottom left, bottom right, top right, top left, and its part of the boards' picture. */
  const tablero = (q: V[], [u0, v0, u1, v1]: number[]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      letrero.pos.push(...q[i])
      letrero.uv.push(i === 1 || i === 2 ? u1 : u0, i >= 2 ? v1 : v0)
      letrero.col.push(0.8, 0.8, 0.8)
    }
  }
  /** A limb: three faces tapering from `a` to `b`, lit by the moon. */
  const rama = (a: V, b: V, ra: number, rb: number, hex: number) => {
    const va = vec(a), vb = vec(b), eje = vb.clone().sub(va).normalize()
    const u = new Vector3(1, 0, 0).cross(eje)
    if (u.lengthSq() < 0.01) u.set(0, 0, 1).cross(eje)
    u.normalize()
    const w = eje.clone().cross(u)
    const hacia = (k: number) => u.clone().multiplyScalar(Math.cos(k * 2.0944)).addScaledVector(w, Math.sin(k * 2.0944))
    for (let k = 0; k < 3; k++) {
      const n0 = hacia(k), n1 = hacia(k + 1), sol = 0.55 + 0.7 * Math.max(0, n0.clone().add(n1).normalize().dot(SOL))
      const p0 = va.clone().addScaledVector(n0, ra), p1 = va.clone().addScaledVector(n1, ra)
      const q0 = vb.clone().addScaledVector(n0, rb), q1 = vb.clone().addScaledVector(n1, rb)
      tri([p0, p1, q1], hex, [sol, sol, sol])
      tri([p0, q1, q0], hex, [sol, sol, sol])
    }
  }

  // ---- the ground: strips from the road's edge to the dark, their heights and colours a function of where they are
  for (const lado of [-1, 1]) {
    for (let i = 0; i < CORTES.length - 1; i++) {
      for (let z = 0; z < TRAMO; z += PASO_Z) {
        const esquina = (e: number, zz: number) => {
          const d = d0 + zz
          // the gravel's edge and the ditch's are broken, the same for the strips on both sides of each
          const ee = e >= CORTES[1] && e <= CORTES[3] ? e + (ruido(d % PERIODO, lado, e) - 0.5) * 0.5 : e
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
  /** Olive and straw. */
  // grass close to the ground's value; bushes a step lighter, so they still read on a phone
  const SECOS = [0x2e2b1b, 0x36311e, 0x25281d, 0x332d1c], HOJAS = [0x34442f, 0x3d4933, 0x38412c, 0x444830]

  for (const o of lista) {
    const { x, medio, alto } = o, z = -o.z, s = o.n, d = d0 + o.z, lado = x > 0 ? 1 : -1, e = fuera(x)
    const y = altura(lado, e, d)
    const r = (k: number) => ruido(s % 1000, k)
    const paja = SECOS[s % SECOS.length], verde = HOJAS[s % HOJAS.length]
    switch (o.clase) {
      case 'mata': {
        for (let k = 0; k < 6; k++) {
          const t = k * 1.05 + r(k) * 2
          hoja([x, y - 0.05, z], [x + Math.cos(t) * medio * 0.9, y + alto * (0.55 + 0.45 * r(k + 3)), z + Math.sin(t) * medio * 0.9], medio * 0.13, paja, 0.5, 1.2)
        }
        break
      }
      // thorn scrub: a low ragged mound sitting on the ground, widest at the bottom; one in four is half bare
      case 'arbusto': {
        const gordo = Math.min(medio * 0.52, alto * 0.48), seco = s % 4 === 0
        for (let k = 0; k < (seco ? 3 : 5); k++) {
          const t = k * 1.55 + r(k) * 1.2, a = medio * (k ? 0.32 + 0.22 * r(k + 5) : 0), g = gordo * (k < 2 ? 1 : 0.55 + 0.25 * r(k + 3))
          const c: V = [x + Math.cos(t) * a, y + g * 0.4 + (k < 2 ? 0 : alto * 0.3 * r(k + 9)), z + Math.sin(t) * a]
          forma(FOLLAJE[(s + k) % 3], matriz(c, [g, g * (k ? 0.9 : 1.15), g], [0, t, 0]), verde, [y, alto * 0.8])
          for (let j = 0; j < 3; j++) {
            const v = t + (j - 1) * 1.3
            hoja(c, [c[0] + Math.cos(v) * g * 1.5, c[1] + g * (1.6 * r(k * 3 + j) - 0.3), c[2] + Math.sin(v) * g * 1.5], 0.07, verde, 0.9, 1.4)
          }
        }
        if (seco) for (let k = 0; k < 5; k++) {
          const t = k * 1.26 + r(k + 12), a = medio * (0.5 + 0.4 * r(k + 14))
          rama([x, y + 0.1, z], [x + Math.cos(t) * a, y + alto * (0.5 + 0.55 * r(k + 16)), z + Math.sin(t) * a], 0.035, 0.008, 0x5c5143)
        }
        break
      }
      // a thorn tree: short crooked trunks under a ragged dome widest at the bottom; one in three bare, one in three half bare
      case 'arbol': {
        const estado = s % 3, corteza = estado ? 0x40342a : 0x6a5d4e
        const conHoja = (a: number) => estado === 2 || (estado === 1 && Math.cos(a - s) > -0.15)
        const tallos = 2 + (s % 2)
        for (let k = 0; k < tallos; k++) {
          const t = k * ((2 * Math.PI) / tallos) + r(k) * 1.5, abre = medio * (0.2 + 0.25 * r(k + 4))
          const pie: V = [x + Math.cos(t) * 0.12, y - 0.1, z + Math.sin(t) * 0.12]
          const codo: V = [x + Math.cos(t + r(k + 1) - 0.5) * abre, y + alto * (0.2 + 0.12 * r(k + 2)), z + Math.sin(t + r(k + 1) - 0.5) * abre]
          const punta: V = [x + Math.cos(t) * abre * 1.4, y + alto * (0.55 + 0.3 * r(k + 3)), z + Math.sin(t) * abre * 1.4]
          rama(pie, codo, alto * 0.04, alto * 0.026, corteza)
          rama(codo, punta, alto * 0.026, alto * 0.01, corteza)
          for (let j = 0; j < (estado === 2 ? 2 : 5); j++) {
            const de = j % 2 ? codo : punta, v = t + (r(k * 7 + j) - 0.5) * 4
            rama(de, [de[0] + Math.cos(v) * medio * 0.4, de[1] + alto * (0.04 + 0.24 * r(k * 5 + j + 8)), de[2] + Math.sin(v) * medio * 0.4], alto * 0.011, alto * 0.004, corteza)
          }
        }
        // rings of lumps: a wide low one, a narrower one, a small top
        let n = 0
        for (const [sube, abre, gordo, cuantos] of [[0.2, 0.66, 0.24, 6], [0.43, 0.42, 0.21, 5], [0.63, 0.15, 0.16, 2]]) {
          for (let k = 0; k < cuantos; k++, n++) {
            const a = (k * 2 * Math.PI) / cuantos + r(n + 20) * 0.9
            if (!conHoja(a)) continue
            const g = alto * gordo * (0.7 + 0.6 * r(n + 40))
            const c: V = [x + Math.cos(a) * medio * abre, y + alto * (sube + (r(n + 60) - 0.5) * 0.14), z + Math.sin(a) * medio * abre]
            forma(FOLLAJE[(s + n) % 3], matriz(c, [g, g * 0.9, g], [0, a, 0]), verde, [y, alto * 0.55])
            for (let j = 0; j < 2; j++) {
              const v = a + (j - 0.5) * 1.4
              hoja(c, [c[0] + Math.cos(v) * g * 1.6, c[1] + g * (1.5 * r(n * 2 + j) - 0.5), c[2] + Math.sin(v) * g * 1.6], 0.09, verde, 0.9, 1.4)
            }
          }
        }
        break
      }
      case 'agave': {
        for (let k = 0; k < 16; k++) {
          const t = k * 2.4 + r(k), fuerte = k < 6 ? 0.45 : 1
          hoja([x, y - 0.05, z], [x + Math.cos(t) * medio * fuerte, y + alto * (k < 6 ? 0.95 : 0.3 + 0.35 * r(k + 2)), z + Math.sin(t) * medio * fuerte], medio * 0.14, k % 2 ? 0x303c32 : 0x3d4a3e, 0.6, 1.5)
        }
        break
      }
      // a rock set into the slope it lies on so that it stands out as a ledge, longer along the road than it is tall; `alto` is its radius
      case 'roca': {
        const m = (altura(lado, e + 0.5, d) - altura(lado, e - 0.5, d)), l = Math.hypot(m, 1), hunde = alto * 0.12
        const donde: V = [x + (lado * m * hunde) / l, y - hunde / l + alto * 0.08, z]
        forma(PIEDRAS[s % 3], matriz(donde, [alto * (0.95 + 0.2 * r(1)), alto * (0.5 + 0.2 * r(2)), alto * (1.2 + 0.5 * r(3))], [0, r(4) - 0.5, (r(5) - 0.5) * 0.3]), [0x4d4236, 0x443a2f, 0x53463a][s % 3], [y - alto * 0.55, alto * 1.1])
        break
      }
      case 'monte': {
        // a ragged wall of crowns with gaps, its profile a function of the distance along the slice
        const perfil = (zz: number) => {
          const dd = (d0 + zz) % PERIODO, t = (2 * Math.PI * dd) / PERIODO
          const hueco = Math.sin(7 * t + e) + 0.6 * Math.sin(13 * t + lado)
          // the gaps open and close over some metres: a sharp edge stands out in the haze as a tower
          const lleno = Math.min(1, Math.max(0, (hueco + 1.15) / 0.8))
          return 0.15 + (alto * (0.5 + 0.25 * Math.abs(Math.sin(31 * t + e)) + 0.25 * ruido(dd, e, lado)) - 0.15) * lleno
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
        tablero([[x - 0.34, y + 0.95, z + 0.04], [x + 0.34, y + 0.95, z + 0.04], [x + 0.34, y + alto, z + 0.04], [x - 0.34, y + alto, z + 0.04]], [0, 0.02, 0.15, 0.98])
        break
      }
      // the green board cantilevered over the shoulder from a tall white post, as on the owner's road
      case 'senal': {
        caja([x, (alto + y) / 2, z - 0.2], [0.28, alto - y, 0.28], 0xb9bdb8)
        caja([x, y + 0.1, z - 0.2], [0.75, 0.35, 0.75], 0x6a6a66)
        for (const h of [5.3, 6.2]) caja([x - 1.9, h, z - 0.12], [3.8, 0.1, 0.1], 0x8d918e)
        tablero([[x - 3.95, 5, z], [x - 0.15, 5, z], [x - 0.15, 6.5, z], [x - 3.95, 6.5, z]], [0.1875, 0.02, 0.9375, 0.98])
        break
      }
      // a corrugated beam on posts, with orange reflectors, facing the road
      case 'riel': {
        const largo = o.largo
        // the W profile: the height of each fold and how far it stands toward the road
        const perfil: [number, number][] = [[0.48, 0], [0.55, 0.08], [0.62, 0.01], [0.66, 0.01], [0.715, 0.08], [0.745, 0.08], [0.8, 0]]
        const tonos = [0x414b50, 0x414b50, 0x293237, 0x707978, 0x98a1a0, 0x707978]
        for (let k = 0; k < tonos.length; k++) {
          const [a, p] = perfil[k], [b, q] = perfil[k + 1]
          cara([[x - p, a, z + largo], [x - p, a, z - largo], [x - q, b, z - largo], [x - q, b, z + largo]], tonos[k])
        }
        for (const dz of [-1, 1]) caja([x + 0.06, (0.74 + y) / 2, z + dz], [0.09, 0.74 - y + 0.1, 0.12], 0x4a5055)
        cara([[x - 0.09, 0.59, z + 0.09], [x - 0.09, 0.59, z - 0.09], [x - 0.09, 0.69, z - 0.09], [x - 0.09, 0.69, z + 0.09]], 0xff8a1e)
        break
      }
      // the narrow black and yellow marker where the rail starts and ends
      case 'tope': {
        caja([x, (y + 0.5) / 2, z - 0.02], [0.08, 0.5 - y + 0.1, 0.08], 0x4a5055)
        for (let k = 0; k < 5; k++) cara([[x - medio, 0.5 + k * 0.14, z], [x + medio, 0.5 + k * 0.14, z], [x + medio, 0.64 + k * 0.14, z], [x - medio, 0.64 + k * 0.14, z]], k % 2 ? 0x14120c : 0xb78b27)
        break
      }
      // a yellow board with a black arrowhead, on a post; dimmer than the coins
      case 'chevron': {
        const a = 0.75, b = 1.95, c = (a + b) / 2
        caja([x, (a + y) / 2, z - 0.04], [0.09, a - y + 0.1, 0.09], 0x9a9c98)
        cara([[x - medio, a, z], [x + medio, a, z], [x + medio, b, z], [x - medio, b, z]], 0xb78b27)
        for (const s of [-1, 1]) cara([[x - 0.26, c + s * 0.5, z + 0.02], [x + 0.02, c + s * 0.5, z + 0.02], [x + 0.3, c, z + 0.02], [x + 0.02, c, z + 0.02]], 0x14120c)
        break
      }
      // the overpass, from the lowest beam up: three girders, the slab's lip, a concrete parapet with its painted cap;
      // T-headed piers on land, earth banks holding its ends; its own shade is painted on the road
      case 'puente': {
        const centro = ESPEJO / 2, medioT = 40, G = GALIBO
        const FRENTE = 0x555451, HUNDIDO = 0x343639, BAJO = 0x202328
        /** A block with a flat colour a face; only the faces the camera can see (it looks up at them from in front). */
        const bloque = (c: V, t: V, frente: number, lados: number, bajo: number) => {
          const x0 = c[0] - t[0] / 2, x1 = c[0] + t[0] / 2, y0 = c[1] - t[1] / 2, y1 = c[1] + t[1] / 2, z0 = c[2] - t[2] / 2, z1 = c[2] + t[2] / 2
          cara([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], frente)
          cara([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], bajo)
          for (const lx of [x0, x1]) cara([[lx, y0, z0], [lx, y0, z1], [lx, y1, z1], [lx, y1, z0]], lados)
        }
        for (const dz of [-1.7, 0, 1.7]) bloque([centro, G + 0.325, z + dz], [medioT * 2, 0.65, 0.5], HUNDIDO, HUNDIDO, BAJO)
        bloque([centro, G + 0.775, z], [medioT * 2, 0.25, 5.6], FRENTE, FRENTE, BAJO)
        bloque([centro, G + 1.25, z + 2.62], [medioT * 2, 0.7, 0.3], FRENTE, HUNDIDO, BAJO)
        bloque([centro, G + 1.675, z + 2.65], [medioT * 2, 0.15, 0.4], 0x9b7336, 0x7a5a2a, BAJO)
        for (const lado of [-1, 1]) {
          for (const fueraDe of [3.2, 17]) {
            const px = equis(lado, fueraDe), py = altura(lado, fueraDe, d), cuello = G - 1
            bloque([px, (cuello + py - 0.3) / 2, z], [1.2, cuello - py + 0.3, 2.6], FRENTE, HUNDIDO, BAJO)
            // the head, 3.5 m wide on two sloping haunches
            const zf = z + 1.9, za = z - 1.9
            cara([[px - 0.6, cuello, zf], [px + 0.6, cuello, zf], [px + 1.75, G - 0.3, zf], [px - 1.75, G - 0.3, zf]], FRENTE)
            bloque([px, G - 0.15, z], [3.5, 0.3, 3.8], FRENTE, HUNDIDO, BAJO)
            for (const k of [-1, 1]) cara([[px + k * 0.6, cuello, zf], [px + k * 1.75, G - 0.3, zf], [px + k * 1.75, G - 0.3, za], [px + k * 0.6, cuello, za]], HUNDIDO)
            // the dark where it meets the ground
            cara([[px - 1.5, py + 0.04, z + 2.3], [px + 1.5, py + 0.04, z + 2.3], [px + 1.5, py + 0.04, z - 2.3], [px - 1.5, py + 0.04, z - 2.3]], 0x191a13)
          }
          const orilla = centro + lado * medioT, pie = orilla + lado * 18, suelo0 = altura(lado, fuera(pie), d) - 0.6, alta = G + 0.6
          tri([vec([orilla, suelo0 - 1, z + 3]), vec([pie, suelo0, z + 3]), vec([orilla, alta, z + 3])], 0x333a22, [1, 1, 1])
          cara([[orilla, alta, z + 3], [pie, suelo0, z + 3], [pie, suelo0, z - 3], [orilla, alta, z - 3]], 0x3a4027)
        }
        if (!gris) sombra = franjaSombra(z)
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

  return { solido: solido.geo()!, letrero: letrero.geo(true), sombra }
}

/** The overpass's shade across both carriageways at `z`: black, its opacity fading in and out along the road. */
function franjaSombra(z: number) {
  const filas: [number, number][] = [[5, 0], [3, 0.4], [1.5, 0.55], [-1.5, 0.55], [-3, 0.4], [-5, 0]]
  const pos: number[] = [], col: number[] = []
  for (let k = 0; k < filas.length - 1; k++) {
    const [za, a] = filas[k], [zb, b] = filas[k + 1]
    for (const [px, pz, alfa] of [[CALZADA.izq, za, a], [CALZADA.der, za, a], [CALZADA.der, zb, b], [CALZADA.izq, za, a], [CALZADA.der, zb, b], [CALZADA.izq, zb, b]]) {
      pos.push(px, 0.025, z + pz)
      col.push(0, 0, 0, alfa)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 4))
  return g
}
