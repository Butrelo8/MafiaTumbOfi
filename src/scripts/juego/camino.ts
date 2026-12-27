// The game's own road and headlight pool, painted on canvases at start-up: one clean three-lane carriageway used twice (the
// other one mirrored), a median between them, and the pool fading to nothing inside its quad.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, RepeatWrapping, SRGBColorSpace,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ESPEJO, MEDIANA, NUESTRA } from '../../lib/juegoOrilla'

const PERIODO = 192, DESDE = -384, HASTA = 768
const paso = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const ruido = (x: number, y: number) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296 - 0.5
}

function pintar(ancho: number, alto: number, pixel: (i: number, j: number, rgb: number[]) => void) {
  const c = Object.assign(document.createElement('canvas'), { width: ancho, height: alto })
  const g = c.getContext('2d')!, d = g.createImageData(ancho, alto), rgb = [0, 0, 0]
  for (let j = 0, n = 0; j < alto; j++) {
    for (let i = 0; i < ancho; i++, n += 4) {
      pixel(i, j, rgb)
      d.data[n] = rgb[0]; d.data[n + 1] = rgb[1]; d.data[n + 2] = rgb[2]; d.data[n + 3] = 255
    }
  }
  g.putImageData(d, 0, 0)
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, anisotropy: 8 })
}

/** One period of a carriageway: yellow at the median, two dashed lines, white at the shoulder, the lamps' amber outside. */
function calzada() {
  const W = 256, H = 4096, pxm = W / (NUESTRA.der - NUESTRA.izq)
  const LINEAS = [
    { x: -3.52, rgb: [168, 128, 36], rayas: false }, { x: -0.03, rgb: [138, 138, 132], rayas: true },
    { x: 3.47, rgb: [138, 138, 132], rayas: true }, { x: 6.96, rgb: [132, 132, 126], rayas: false },
  ]
  const t = pintar(W, H, (i, j, c) => {
    const x = NUESTRA.izq + (i + 0.5) / pxm, y = ((j + 0.5) / H) * PERIODO
    let r = 33, v = 35, a = 40
    // tyre tracks and the oil line between them, in each lane
    let gasto = 0
    for (const centro of [-1.775, 1.72, 5.215]) {
      const d = Math.abs(x - centro)
      if (d < 1.75) gasto = -3.5 * Math.max(0, 1 - Math.abs(d - 0.85) / 0.4) - 2 * Math.max(0, 1 - d / 0.3)
    }
    if (x > 7.55) { r = 36; v = 30; a = 24; gasto = 9 * ruido(i >> 1, j >> 1) } // gravel
    else if (x > 7.1) { r = 27; v = 28; a = 31 }
    const grano = gasto + 5 * ruido(i, j >> 1) + 2 * Math.sin((y / PERIODO) * 2 * Math.PI * 7 + x * 0.7)
    r += grano; v += grano; a += grano
    for (const l of LINEAS) {
      const cubre = Math.min(1, Math.max(0, (0.085 - Math.abs(x - l.x)) * pxm + 0.5))
      if (cubre <= 0 || (l.rayas && y % 16 > 5)) continue
      const k = cubre * (0.9 + 0.2 * ruido(i >> 2, j >> 3))
      r += (l.rgb[0] - r) * k; v += (l.rgb[1] - v) * k; a += (l.rgb[2] - a) * k
    }
    // the sodium lamps, every 64 m, light the outer side
    const dy = ((y % 64) - 32) / 10, luz = Math.exp(-(dy * dy) - ((x - 7.4) / 4) ** 2)
    c[0] = r * (1 + 1.2 * luz) + 52 * luz
    c[1] = v * (1 + 0.9 * luz) + 28 * luz
    c[2] = a * (1 + 0.4 * luz) + 5 * luz
  })
  t.wrapT = RepeatWrapping
  return t
}

type V = [number, number, number]
function plano(esquinas: V[], uv: number[][]) {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(esquinas.flat()), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv.flat()), 2))
  g.setIndex([0, 1, 2, 0, 2, 3])
  return g
}
/** A strip of road from x0 to x1 at height y, its picture's left edge at x0; `y` metres along is z = -y. */
function franja(x0: number, x1: number, alto: number, corrido = 0) {
  const u = x0 < x1 ? [0, 1] : [1, 0], [a, b] = x0 < x1 ? [x0, x1] : [x1, x0]
  const v0 = (DESDE + corrido) / PERIODO, v1 = (HASTA + corrido) / PERIODO
  return plano([[a, alto, -DESDE], [b, alto, -DESDE], [b, alto, -HASTA], [a, alto, -HASTA]], [[u[0], v0], [u[1], v0], [u[1], v1], [u[0], v1]])
}

/** Both carriageways and the median; it moves with the road and wraps every `PERIODO`. */
export function crearCamino() {
  const g = new Group()
  const asfalto = new MeshBasicMaterial({ map: calzada(), toneMapped: false })
  // ours, and the same picture mirrored with its lamp pools half way between
  g.add(new Mesh(mergeGeometries([franja(NUESTRA.izq, NUESTRA.der, 0), franja(ESPEJO - NUESTRA.izq, ESPEJO - NUESTRA.der, 0, 32)])!, asfalto))
  const { izq, der } = MEDIANA
  const franjas = ([[izq, izq + 0.18, 0x45443f], [izq + 0.18, der - 0.18, 0x151810], [der - 0.18, der, 0x45443f]] as const).map(([x0, x1, hex]) => {
    const f = franja(x0, x1, 0), c = new Color(hex)
    f.setAttribute('color', new BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap(() => [c.r, c.g, c.b])), 3))
    return f
  })
  g.add(new Mesh(mergeGeometries(franjas)!, new MeshBasicMaterial({ vertexColors: true, toneMapped: false })))
  return g
}

/** The headlights' pool: the truck's two lamps, at z = -2.78, thrown forward. It stays with the truck. */
export function crearCharco() {
  const X0 = -6.5, X1 = 10, Z0 = -2, Z1 = 46 // metres ahead
  const t = pintar(192, 512, (i, j, c) => {
    const x = X0 + ((i + 0.5) / 192) * (X1 - X0), d = Z1 - ((j + 0.5) / 512) * (Z1 - Z0) - 2.78
    let luz = 0
    if (d > 0) {
      for (const faro of [1.08, 2.36]) {
        const ancho = 0.3 + d * 0.2
        luz += Math.exp(-(((x - faro) / ancho) ** 2)) / (1 + (d / 11) ** 2)
      }
      luz *= paso(0, 1.6, d) * (1 - paso(14, 36, d))
    }
    // exactly zero at the quad's sides, whatever the cone does
    luz *= paso(0, 2.5, x - X0) * paso(0, 2.5, X1 - x)
    const tramado = luz > 0.004 ? ruido(i, j) : 0
    c[0] = 112 * luz + tramado
    c[1] = 101 * luz + tramado
    c[2] = 76 * luz + tramado
  })
  const p = new Mesh(plano([[X0, 0.02, -Z0], [X1, 0.02, -Z0], [X1, 0.02, -Z1], [X0, 0.02, -Z1]], [[0, 0], [1, 0], [1, 1], [0, 1]]),
    new MeshBasicMaterial({ map: t, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }))
  p.renderOrder = 1
  return p
}
