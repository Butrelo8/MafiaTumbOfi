// Ticket 31: carries the full cast's baked light onto the opening's simplified bodies (`<rig>_cuerpo` in parada-brazos.glb).
// Each simplified vertex takes the bake of the nearest vertex of the same rider in reparto.glb (bind pose; the bake only holds the vertices a rail
// camera sees, the rest keep the cast's flat factor), and the result goes into cabina-horno-p.bin as `cuerpo/<rig>` entries, so the swap to the
// full cast does not step in light on phones. Run after scripts/vivo-cortar.mjs and scripts/vivo-horno-empaquetar.py; safe to run again
// (it drops its own entries first). The existing entries are copied byte for byte.
//   GT=<gltf-transform deps dir> bun scripts/vivo-cuerpo-horno.mjs [public/vivo]
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { decodificarHorno } from '../src/lib/vivoHorno.ts'

const req = createRequire(join(process.env.GT ?? '.', 'node_modules', 'x.js'))
const { NodeIO } = req('@gltf-transform/core')
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions')
const draco3d = req('draco3dgltf')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() })
const dir = process.argv[2] ?? 'public/vivo'
const RADIO = Number(process.env.CUERPO_RADIO ?? 0.012) // metres, the neighbourhood whose baked light is averaged

// ---- the opening payload: header + one byte run per mesh (varint index deltas, then three planes of n bytes)
const bytes = new Uint8Array(gunzipSync(readFileSync(join(dir, 'cabina-horno-p.bin'))))
const lh = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true)
const cab = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + lh)))
const trozos = []
let p = 4 + lh
for (const m of cab.mesh) {
  const ini = p
  for (let i = 0; i < m.n; i++) while (bytes[p++] & 0x80);
  p += 3 * m.n
  trozos.push({ m, datos: bytes.subarray(ini, p) })
}
const propios = trozos.filter((t) => !t.m.k.startsWith('cuerpo/'))
const [lb, cb] = cab.bits
const redondear = (x, q) => Math.min(255, Math.max(0, ((x + ((1 << q) >> 1)) >> q) << q))

// ---- the cast's bake and both position sets
const reparto = decodificarHorno(new Uint8Array(gunzipSync(readFileSync(join(dir, 'cabina-horno-reparto-p.bin')))))
const posiciones = async (archivo, nombre) => {
  const doc = await io.read(join(dir, archivo))
  const n = doc.getRoot().listNodes().find((x) => x.getName() === nombre)
  return n.getMesh().listPrimitives()[0].getAttribute('POSITION').getArray()
}
const nuevos = []
for (const rig of ['alejandro_v5', 'diego_v5', 'hector_v5', 'manager_v5']) {
  const h = reparto.get(`reparto/${rig}`)
  const A = await posiciones('parada-brazos.glb', `${rig}_cuerpo`), B = await posiciones('reparto.glb', rig)
  if (B.length / 3 !== h.v) throw new Error(`${rig}: reparto.glb has ${B.length / 3} vertices, the bake ${h.v}`)
  const rango = new Int32Array(h.v).fill(-1)
  h.idx.forEach((v, k) => { rango[v] = k })
  const idx = [], rgb = []
  let peor = 0
  for (let i = 0; i < A.length / 3; i++) {
    let mejor = -1, d2 = Infinity, horneado = -1, d2h = Infinity, vecinos = 0
    const suma = [0, 0, 0]
    const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2]
    for (let j = 0; j < h.v; j++) {
      const dx = B[j * 3] - x, dy = B[j * 3 + 1] - y, dz = B[j * 3 + 2] - z
      const d = dx * dx + dy * dy + dz * dz
      if (d < d2) { d2 = d; mejor = j }
      if (rango[j] >= 0) {
        if (d < d2h) { d2h = d; horneado = j }
        if (d < RADIO * RADIO) { vecinos++; for (let c = 0; c < 3; c++) suma[c] += h.rgb[rango[j] * 3 + c] }
      }
    }
    peor = Math.max(peor, d2)
    // a UV seam duplicates a vertex: of the copies within 1 mm, take the one the bake holds
    if (horneado >= 0 && d2h <= d2 + 1e-6) mejor = horneado
    // the bake is noisy per vertex (Cycles samples) and a simplified vertex spreads its value over a big triangle: average the baked vertices around it
    if (vecinos) { idx.push(i); rgb.push(suma[0] / vecinos, suma[1] / vecinos, suma[2] / vecinos) }
    else if (rango[mejor] >= 0) { idx.push(i); rgb.push(...h.rgb.subarray(rango[mejor] * 3, rango[mejor] * 3 + 3)) }
  }
  // packed as vivo-horno-empaquetar.py does: gamma bytes against the opening's own gain, luma and chroma rounded to the tier's steps
  const n = idx.length, g8 = new Uint8Array(n), dr = new Uint8Array(n), db = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const [r, g, b] = [0, 1, 2].map((c) => Math.round(Math.pow(Math.min(1, Math.max(0, rgb[i * 3 + c] / cab.gain)), 1 / 2.2) * 255))
    const gq = redondear(g, 8 - lb)
    g8[i] = gq; dr[i] = redondear(r - gq + 128, 8 - cb); db[i] = redondear(b - gq + 128, 8 - cb)
  }
  const varint = []
  let prev = 0
  for (const v of idx) { let d = v - prev; prev = v; while (d >= 0x80) { varint.push((d & 0x7f) | 0x80); d >>= 7 } varint.push(d) }
  nuevos.push({ m: { k: `cuerpo/${rig}`, v: A.length / 3, w: A.length / 3, n, r: h.resto }, datos: Uint8Array.from([...varint, ...g8, ...dr, ...db]) })
  console.log(`${rig}: ${A.length / 3} vertices, ${n} baked, farthest match ${Math.sqrt(peor).toFixed(4)} m`)
}

const todos = [...propios, ...nuevos]
const cabeza = new TextEncoder().encode(JSON.stringify({ ...cab, mesh: todos.map((t) => t.m) }))
const salida = new Uint8Array(4 + cabeza.length + todos.reduce((s, t) => s + t.datos.length, 0))
new DataView(salida.buffer).setUint32(0, cabeza.length, true)
salida.set(cabeza, 4)
let o = 4 + cabeza.length
for (const t of todos) { salida.set(t.datos, o); o += t.datos.length }
const gz = gzipSync(salida, { level: 9 })
writeFileSync(join(dir, 'cabina-horno-p.bin'), gz)
console.log('cabina-horno-p.bin', gz.length, 'bytes')
