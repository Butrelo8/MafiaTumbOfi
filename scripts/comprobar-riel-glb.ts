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
import { segTri } from './geom-segmento.mjs'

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

const norma = (a: V3) => Math.hypot(a[0], a[1], a[2])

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
