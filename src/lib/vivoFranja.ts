// The name strip on the windshield, fitted to the glass it sits on (the GLB's plane was made 1.25 m wide for an older truck).
// Truck-local glTF coordinates: x across (the truck's centre is CENTRO), y up, -z forward.
export type Punto = [number, number, number]
export type Tri = [Punto, Punto, Punto]

export const CENTRO = 1.72
const ESQUINA = 0.02 // how far under the glass's top its rounded corners start
/** Height along the slope, the gap to the glass edge (sides and top) and the lift off the glass, in metres: it reads as vinyl stuck on. `filas`: rows of the grid. */
export const FRANJA = { alto: 0.11, margen: 0.001, separacion: 0.001, letras: 1, filas: 3 }

function normal([a, b, c]: Tri): Punto {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
}

/** Indices of the windshield's outer face: the largest connected patch of forward-facing glass ahead of the cab's middle (the
 * same material also covers the roof pane, the side windows and the rear quarters). */
export function caraParabrisas(tris: Tri[]) {
  const frente: number[] = [], area = new Map<number, number>()
  tris.forEach((t, i) => {
    const n = normal(t), l = Math.hypot(...n)
    if (l && n[2] / l < -0.4 && t.every((p) => p[2] < -0.4)) { frente.push(i); area.set(i, l / 2) }
  })
  const padre = new Map<string, string>()
  const clave = (p: Punto) => p.map((v) => Math.round(v * 1e4)).join()
  const raiz = (k: string): string => {
    let r = k
    while (padre.has(r)) r = padre.get(r)!
    if (r !== k) padre.set(k, r)
    return r
  }
  for (const i of frente) {
    const [a, b, c] = tris[i].map(clave)
    for (const o of [b, c]) { const x = raiz(a), y = raiz(o); if (x !== y) padre.set(y, x) }
  }
  const grupos = new Map<string, { area: number; tris: number[] }>()
  for (const i of frente) {
    const k = raiz(clave(tris[i][0])), g = grupos.get(k) ?? { area: 0, tris: [] }
    g.area += area.get(i)!; g.tris.push(i); grupos.set(k, g)
  }
  return [...grupos.values()].sort((a, b) => b.area - a.area)[0]?.tris ?? []
}

/** Where the plane `eje` = `valor` cuts the glass: the range of the other in-plane axis (x for a horizontal cut, y for a vertical one). */
function corte(tris: Tri[], eje: 0 | 1, valor: number): [number, number] | null {
  const otro = 1 - eje
  let min = Infinity, max = -Infinity
  for (const t of tris) for (let k = 0; k < 3; k++) {
    const a = t[k], b = t[(k + 1) % 3]
    if ((a[eje] - valor) * (b[eje] - valor) > 0 || a[eje] === b[eje]) continue
    const v = a[otro] + (b[otro] - a[otro]) * (valor - a[eje]) / (b[eje] - a[eje])
    if (v < min) min = v
    if (v > max) max = v
  }
  return min <= max ? [min, max] : null
}

/** The glass depth at (x, y); outside every triangle, the depth of the nearest point on a triangle's side. */
function zVidrio(tris: Tri[], x: number, y: number) {
  let cerca = 0, d = Infinity
  for (const t of tris) {
    const [a, b, c] = t
    const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if (Math.abs(det) > 1e-9) {
      const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det
      const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return u * a[2] + v * b[2] + (1 - u - v) * c[2]
    }
    for (let k = 0; k < 3; k++) {
      const p = t[k], s = t[(k + 1) % 3], dx = s[0] - p[0], dy = s[1] - p[1], l = dx * dx + dy * dy
      const h = l ? Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / l)) : 0
      const q = (p[0] + h * dx - x) ** 2 + (p[1] + h * dy - y) ** 2
      if (q < d) { d = q; cerca = p[2] + h * (s[2] - p[2]) }
    }
  }
  return cerca
}

/** |z| of the glass's mean normal: the cosine of its rake, so a length along the slope times this is its height. */
function caida(tris: Tri[]) {
  const s = [0, 0, 0]
  for (const t of tris) normal(t).forEach((v, k) => (s[k] += v))
  return Math.abs(s[2]) / Math.hypot(...s)
}

/** A strip across the top of the windshield `tris`: its top and ends follow the glass outline at `margen`, lifted `separacion`
 * toward the viewer. Returns the vertices, the triangle index (front faces look forward) and the mid height. */
export function franjaEnParabrisas(tris: Tri[], cols = 32, filas = FRANJA.filas) {
  const cos = caida(tris), { alto, margen, separacion } = FRANJA
  const cima = (x: number) => (corte(tris, 0, x) ?? corte(tris, 0, CENTRO)!)[1]
  const pos = new Float32Array((cols + 1) * (filas + 1) * 3), idx: number[] = []
  // heights come from the top edge only, between its two corners (the glass's width just under its highest point): a height
  // taken at the vertex's own x would follow the slanted side down to the bottom corner
  const [x0, x1] = corte(tris, 1, cima(CENTRO) - ESQUINA)!
  for (let f = 0; f <= filas; f++) for (let c = 0; c <= cols; c++) {
    const y = cima(x0 + (x1 - x0) * c / cols) - margen * cos - (f / filas) * alto * cos
    const [izq, der] = corte(tris, 1, y)!
    const x = izq + margen + (der - izq - 2 * margen) * c / cols
    pos.set([x, y, zVidrio(tris, x, y) - separacion / cos], (f * (cols + 1) + c) * 3)
  }
  for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
    const a = f * (cols + 1) + c, b = a + 1, d = a + cols + 1
    idx.push(a, b, d, b, d + 1, d)
  }
  // a flat triangle over curved glass can dip behind it between its corners: bring those corners forward by what is missing
  for (let pasada = 0; pasada < 3; pasada++) for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3]
    for (const w of [[0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]]) {
      const [x, y, z] = [0, 1, 2].map((k) => w[0] * pos[v[0] + k] + w[1] * pos[v[1] + k] + w[2] * pos[v[2] + k])
      const falta = separacion * 0.6 - (zVidrio(tris, x, y) - z)
      if (falta > 0) for (const i of v) pos[i + 2] -= falta
    }
  }
  return{ pos, idx, medio: cima(CENTRO) - (margen + alto / 2) * cos }
}

/** Moves the lettering (vertices, in place) to the middle of the strip, centred, `FRANJA.letras` bigger, laid on the glass just
 * above the strip. */
export function asentarLetras(tris: Tri[], letras: Float32Array, medio: number) {
  const cos = caida(tris), caja = [[Infinity, -Infinity], [Infinity, -Infinity]]
  for (let i = 0; i < letras.length; i += 3) for (let k = 0; k < 2; k++) {
    caja[k][0] = Math.min(caja[k][0], letras[i + k]); caja[k][1] = Math.max(caja[k][1], letras[i + k])
  }
  const [cx, cy] = caja.map(([a, b]) => (a + b) / 2)
  for (let i = 0; i < letras.length; i += 3) {
    const x = CENTRO + (letras[i] - cx) * FRANJA.letras, y = medio + (letras[i + 1] - cy) * FRANJA.letras
    letras[i] = x; letras[i + 1] = y; letras[i + 2] = zVidrio(tris, x, y) - (FRANJA.separacion + 0.0008) / cos
  }
  return letras
}
