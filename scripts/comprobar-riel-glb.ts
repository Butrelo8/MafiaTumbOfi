// Swept-path check of the four-stop rail against the shipped truck geometry (ticket 32).
//   GT=<dir with @gltf-transform/*, draco3dgltf> bun scripts/comprobar-riel-glb.ts [public/vivo]
// Decodes parada-cabina / carroceria / carga (every primitive, glass included: the renderer draws glass translucent but it
// is solid for a camera), applies each node's world matrix, converts three.js axes to Blender's, and sweeps the six visible
// straight legs of the production route (stop -> outgoing pose, incoming pose -> next stop) against every triangle.
// The cut itself is never swept: it is an instantaneous jump between two poses that are each clear. Exit 1 on any
// intersection or on a clearance below MINIMO once the truck's sway is subtracted. A negative control (the continuous legs
// of the old rail) must be caught, or the check is not looking at the geometry.
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { CORTES, PARADAS, type V3 } from '../src/lib/vivoRuta'

const req = createRequire(join(process.env.GT ?? '.', 'node_modules', 'x.js'))
const { NodeIO } = req('@gltf-transform/core')
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions')
const draco3d = req('draco3dgltf')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() })
const dir = process.argv[2] ?? 'public/vivo'
const MINIMO = 0.1 // m, after the sway allowance
const SWAY = (R: number) => 0.008 + (0.006 + 0.0025) * R // vivoSecciones.ts: camion.rotation.z .004 + .002, .x .0025, position.y .008

interface Tri { a: V3; b: V3; c: V3; malla: string; lo: V3; hi: V3 }
const tris: Tri[] = []
const cuenta: Record<string, number> = {}
for (const f of ['parada-cabina', 'parada-carroceria', 'parada-carga']) {
  const doc = await io.read(join(dir, f + '.glb'))
  let n = 0
  for (const nodo of doc.getRoot().listNodes()) {
    const malla = nodo.getMesh()
    if (!malla) continue
    const m = nodo.getWorldMatrix()
    // three.js (x, y, z) -> Blender (x, -z, y)
    const pt = (v: number[]): V3 => {
      const x = m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], y = m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], z = m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]
      return [x, -z, y]
    }
    for (const prim of malla.listPrimitives()) {
      const pos = prim.getAttribute('POSITION')!, idx = prim.getIndices()
      const total = idx ? idx.getCount() : pos.getCount()
      const v = [0, 0, 0]
      const punto = (k: number) => pt(pos.getElement(idx ? idx.getScalar(k) : k, v))
      for (let k = 0; k + 2 < total; k += 3) {
        const [a, b, c] = [punto(k), punto(k + 1), punto(k + 2)]
        tris.push({ a, b, c, malla: malla.getName() || nodo.getName(), lo: [0, 1, 2].map((i) => Math.min(a[i], b[i], c[i])) as V3, hi: [0, 1, 2].map((i) => Math.max(a[i], b[i], c[i])) as V3 })
        n++
      }
    }
  }
  cuenta[f] = n
}
if (Object.values(cuenta).some((n) => n === 0)) throw new Error('empty GLB: ' + JSON.stringify(cuenta))

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norma = (a: V3) => Math.hypot(a[0], a[1], a[2])

/** Closest distance between segments p1-q1 and p2-q2 (Ericson, Real-Time Collision Detection 5.1.9). */
function segSeg(p1: V3, q1: V3, p2: V3, q2: V3) {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r)
  let s: number, t: number
  const c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b
  const lim = (x: number) => Math.max(0, Math.min(1, x))
  if (a <= 1e-12 && e <= 1e-12) { s = t = 0 } else if (a <= 1e-12) { s = 0; t = lim(f / e) } else if (e <= 1e-12) { t = 0; s = lim(-c / a) } else {
    s = den > 1e-12 ? lim((b * f - c * e) / den) : 0
    t = (b * s + f) / e
    if (t < 0) { t = 0; s = lim(-c / a) } else if (t > 1) { t = 1; s = lim((b - c) / a) }
  }
  const x: V3 = [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s], y: V3 = [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t]
  return { d: norma(sub(x, y)), s }
}
/** Closest distance from point p to triangle abc (Ericson 5.1.5). */
function puntoTri(p: V3, a: V3, b: V3, c: V3) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a)
  const d1 = dot(ab, ap), d2 = dot(ac, ap)
  const q = (v: V3) => norma(sub(p, v))
  if (d1 <= 0 && d2 <= 0) return q(a)
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp)
  if (d3 >= 0 && d4 <= d3) return q(b)
  const vc = d1 * d4 - d3 * d2
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return q([a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]) }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp)
  if (d6 >= 0 && d5 <= d6) return q(c)
  const vb = d5 * d2 - d1 * d6
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return q([a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]) }
  const va = d3 * d6 - d5 * d4
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return q([b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]) }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den
  return q([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w])
}
/** Segment p-q against triangle t: 0 when it crosses (either side), else the nearest endpoint / edge distance. */
function segTri(p: V3, q: V3, t: Tri) {
  const e1 = sub(t.b, t.a), e2 = sub(t.c, t.a), d = sub(q, p), h = cross(d, e2), det = dot(e1, h)
  if (Math.abs(det) > 1e-14) {
    const f = 1 / det, s = sub(p, t.a), u = f * dot(s, h), w = f * dot(d, cross(s, e1)), tt = f * dot(e2, cross(s, e1))
    if (u >= 0 && u <= 1 && w >= 0 && u + w <= 1 && tt >= 0 && tt <= 1) return { d: 0, s: tt }
  }
  let mejor = { d: Math.min(puntoTri(p, t.a, t.b, t.c), puntoTri(q, t.a, t.b, t.c)), s: 0 }
  for (const [x, y] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]] as const) {
    const r = segSeg(p, q, x, y)
    if (r.d < mejor.d) mejor = r
  }
  return mejor
}

function barrer(nombre: string, p: V3, q: V3) {
  let mejor = { d: Infinity, s: 0, malla: '' }
  const lo = [0, 1, 2].map((i) => Math.min(p[i], q[i])), hi = [0, 1, 2].map((i) => Math.max(p[i], q[i]))
  for (const t of tris) {
    // reject when the boxes are further apart than the best so far
    const sep = Math.hypot(...[0, 1, 2].map((i) => Math.max(0, lo[i] - t.hi[i], t.lo[i] - hi[i])))
    if (sep >= mejor.d) continue
    const r = segTri(p, q, t)
    if (r.d < mejor.d) mejor = { d: r.d, s: r.s, malla: t.malla }
  }
  const R = Math.max(norma(p), norma(q))
  return { nombre, estatico: mejor.d, conSway: mejor.d - SWAY(R), choca: mejor.d === 0, malla: mejor.malla, s: mejor.s }
}

// the six visible legs of the production route; the cut (salida -> entrada) is never connected
const tramos: [string, V3, V3][] = []
for (let i = 0; i < 3; i++) {
  tramos.push([`${'ABC'[i]} -> out`, PARADAS[i].pos, CORTES[i].salida.pos], [`in -> ${'BCD'[i]}`, CORTES[i].entrada.pos, PARADAS[i + 1].pos])
}
const resultados = tramos.map(([n, p, q]) => barrer(n, p, q))

// negative control: the old rail crossed the truck between stops; these straight stop-to-stop legs must be caught
const control = [0, 1, 2].map((i) => barrer(`control ${'ABC'[i]} -> ${'BCD'[i]}`, PARADAS[i].pos, PARADAS[i + 1].pos))

console.log('triangles', JSON.stringify(cuenta), 'total', tris.length)
for (const r of resultados) console.log(`${r.nombre.padEnd(10)} static ${r.estatico.toFixed(4)} m  with sway ${r.conSway.toFixed(4)} m  nearest ${r.malla} @ ${r.s.toFixed(2)}`)
const choques = resultados.filter((r) => r.choca).length
console.log('visible intersections', choques)
console.log('negative control (stop to stop, no cuts):', control.map((r) => `${r.nombre} ${r.estatico.toFixed(3)} m${r.choca ? ' HIT ' + r.malla : ''}`).join(' | '))
// near-plane corners (0.03 m plane) at the widest lens of each leg, landscape 16:9 and a 0.4-aspect phone: their reach from the camera centre
const alcance = (lens: number, aspecto: number) => { const h = Math.tan(Math.atan(18 / lens) * (aspecto < 1 ? 0.75 : 1)); return Math.hypot(0.03, 0.03 * h, (0.03 * h) / aspecto) }
const lentes = [22, 30, 30, 30, 30, 32]
console.log('near-plane corner reach per leg', lentes.map((l) => Math.max(alcance(l, 16 / 9), alcance(l, 0.4)).toFixed(3)).join(' '), 'm')
const fallos: string[] = []
if (choques) fallos.push(`${choques} visible intersection(s)`)
resultados.forEach((r, i) => { if (r.conSway < Math.max(alcance(lentes[i], 16 / 9), alcance(lentes[i], 0.4))) fallos.push(`${r.nombre} is inside the near-plane corners`) })
for (const r of resultados) if (r.conSway < MINIMO) fallos.push(`${r.nombre} clearance ${r.conSway.toFixed(3)} m < ${MINIMO} m`)
if (!control.some((r) => r.choca)) fallos.push('negative control found no collision: the check is blind')
if (fallos.length) { console.error('FAIL:', fallos.join('; ')); process.exit(1) }
console.log('PASS: 0 visible collisions, minimum clearance with sway', Math.min(...resultados.map((r) => r.conSway)).toFixed(4), 'm')
