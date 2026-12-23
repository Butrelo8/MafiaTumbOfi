// The name strip on the windshield, fitted to the glass it sits on (the GLB's plane was made 1.25 m wide for an older truck).
// Truck-local glTF coordinates: x across (the truck's centre is CENTRO), y up, -z forward.
export type Punto = [number, number, number]
export type Tri = [Punto, Punto, Punto]

export const CENTRO = 1.72
/** Height along the slope, the gap to the glass edge (sides and top), and the lift off the glass, in metres. */
export const FRANJA = { alto: 0.11, margen: 0.02, separacion: 0.006, letras: 1 }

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

/** The glass depth at (x, y); outside every triangle, the depth of the nearest vertex. */
function zVidrio(tris: Tri[], x: number, y: number) {
  let cerca = 0, d = Infinity
  for (const [a, b, c] of tris) {
    const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if (Math.abs(det) > 1e-9) {
      const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det
      const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return u * a[2] + v * b[2] + (1 - u - v) * c[2]
    }
    for (const p of [a, b, c]) { const q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < d) { d = q; cerca = p[2] } }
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
export function franjaEnParabrisas(tris: Tri[], cols = 32, filas = 3) {
  const cos = caida(tris), { alto, margen, separacion } = FRANJA
  const cima = (x: number) => (corte(tris, 0, x) ?? corte(tris, 0, CENTRO)!)[1]
  const pos = new Float32Array((cols + 1) * (filas + 1) * 3), idx: number[] = []
  for (let f = 0; f <= filas; f++) for (let c = 0; c <= cols; c++) {
    let x = CENTRO, y = 0
    for (let paso = 0; paso < 12; paso++) { // x depends on the glass width at y, y on the glass top at x
      y = cima(x) - margen * cos - (f / filas) * alto * cos
      const [izq, der] = corte(tris, 1, y)!
      const meta = izq + margen + (der - izq - 2 * margen) * c / cols
      x += (meta - x) * 0.6
    }
    pos.set([x, y, zVidrio(tris, x, y) - separacion / cos], (f * (cols + 1) + c) * 3)
  }
  for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
    const a = f * (cols + 1) + c, b = a + 1, d = a + cols + 1
    idx.push(a, b, d, b, d + 1, d)
  }
  return { pos, idx, medio: cima(CENTRO) - (margen + alto / 2) * cos }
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
    letras[i] = x; letras[i + 1] = y; letras[i + 2] = zVidrio(tris, x, y) - (FRANJA.separacion + 0.004) / cos
  }
  return letras
}
