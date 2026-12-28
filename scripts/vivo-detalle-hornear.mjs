// Bakes the detail repair (the manager's eyes, Héctor's lip ring and jacket studs) into the shipped cast files. Two steps round
// blender/vivo_banda/detalle_piezas.py, which builds the geometry (work folder, see that folder's README):
//   GT=<gltf-transform deps dir> bun scripts/vivo-detalle-hornear.mjs volcar <public/vivo of the unrepaired files> <work>
//   uv run ... detalle_piezas.py                                               (in <work>)
//   GT=<gltf-transform deps dir> bun scripts/vivo-detalle-hornear.mjs meter <public/vivo of the unrepaired files> <work> [public/vivo]
// `meter` replaces only the compressed bytes of the riders it edits (a re-encode reorders vertices and the phone's light is keyed by
// vertex): the other riders keep theirs, and the edited riders' baked light is carried to the new vertex order. New vertices take the
// light of the old vertex the builder names for them. Then run vivo-banda-empaquetar.mjs; then
//   bun scripts/vivo-detalle-hornear.mjs intactos <public/vivo of the unrepaired files> <work> [public/vivo]
// (the riders the repair does not touch get their shipped pictures back: the packer rewrites all four from the work folder's maps),
// vivo-caras-normales.mjs and vivo-cuerpo-horno.mjs.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

const req = createRequire(join(process.env.GT ?? '.', 'node_modules', 'x.js'))
const { Document, NodeIO } = req('@gltf-transform/core')
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions')
const { draco } = req('@gltf-transform/functions')
const draco3d = req('draco3dgltf')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule(),
})
const DRACO = 'KHR_draco_mesh_compression'
const MALLAS = { 'reparto.glb': ['manager_v5', 'hector_v5', 'diego_v5', 'alejandro_v5'],
  'parada-brazos.glb': ['manager_v5', 'manager_v5_cuerpo', 'hector_v5', 'hector_v5_cuerpo', 'diego_v5_cuerpo', 'alejandro_v5_cuerpo'] }
const BINS = { 'cabina-horno-reparto-p.bin': ['reparto.glb', 'reparto/'], 'cabina-horno-p.bin': ['parada-brazos.glb', 'brazos/'] }
const [paso, origen, trabajo, destino = 'public/vivo', conservarArg = 'alejandro,diego'] = process.argv.slice(2)
const dir = join(trabajo, 'mallas')
const base = (archivo, nombre) => join(dir, `${archivo.replace('.glb', '')}-${nombre}`)
const crudo = (ruta, Tipo) => { const b = readFileSync(ruta); return new Tipo(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }

async function leerMalla(ruta, nombre) {
  const doc = await io.read(ruta)
  const nodo = doc.getRoot().listNodes().find((n) => n.getName() === nombre && n.getMesh())
  const p = nodo.getMesh().listPrimitives()[0]
  const plano = (s, Tipo, k) => { const a = p.getAttribute(s), n = a.getCount(), o = new Tipo(n * k), v = []; for (let i = 0; i < n; i++) o.set(a.getElement(i, v), i * k); return o }
  return {
    pos: plano('POSITION', Float32Array, 3), nor: plano('NORMAL', Float32Array, 3), uv: plano('TEXCOORD_0', Float32Array, 2),
    idx: Uint32Array.from(p.getIndices().getArray()), joints: plano('JOINTS_0', Uint8Array, 4), weights: plano('WEIGHTS_0', Float32Array, 4),
    huesos: nodo.getSkin().listJoints().map((j) => j.getName()),
  }
}
const TIPOS = { pos: Float32Array, nor: Float32Array, uv: Float32Array, idx: Uint32Array, joints: Uint8Array, weights: Float32Array }

if (paso === 'volcar') {
  mkdirSync(dir, { recursive: true })
  for (const [archivo, nombres] of Object.entries(MALLAS)) for (const nombre of nombres) {
    const m = await leerMalla(join(origen, archivo), nombre)
    for (const k in TIPOS) writeFileSync(`${base(archivo, nombre)}-${k}.bin`, Buffer.from(m[k].buffer))
    writeFileSync(`${base(archivo, nombre)}.json`, JSON.stringify({ cabeza: m.huesos.findIndex((h) => /Head(_\d+)?$/.test(h)), huesos: m.huesos }))
    console.log(archivo, nombre, m.pos.length / 3, 'vertices')
  }
  process.exit(0)
}
if (paso !== 'meter' && paso !== 'intactos') throw new Error('usage: vivo-detalle-hornear.mjs volcar|meter|intactos <unrepaired public/vivo> <work> [public/vivo]')

const leerGlb = (ruta) => {
  const b = readFileSync(ruta), largo = b.readUInt32LE(12)
  const json = JSON.parse(b.subarray(20, 20 + largo).toString()), bin = b.subarray(28 + largo)
  return { json, vistas: json.bufferViews.map((v) => bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)) }
}
function guardarGlb(ruta, { json, vistas }) {
  let largo = 0
  const trozos = []
  json.bufferViews = json.bufferViews.map((v, i) => {
    const vista = { ...v, byteOffset: largo, byteLength: vistas[i].length }, relleno = (4 - (vistas[i].length % 4)) % 4
    trozos.push(vistas[i], Buffer.alloc(relleno))
    largo += vistas[i].length + relleno
    return vista
  })
  json.buffers[0].byteLength = largo
  let texto = Buffer.from(JSON.stringify(json))
  texto = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 0x20)])
  const cabecera = (...n) => Buffer.from(Uint32Array.from(n).buffer)
  writeFileSync(ruta, Buffer.concat([cabecera(0x46546c67, 2, 28 + texto.length + largo), cabecera(texto.length, 0x4e4f534a), texto, cabecera(largo, 0x004e4942), ...trozos]))
}

if (paso === 'intactos') {
  const conservar = new Set(conservarArg === 'ninguno' ? [] : conservarArg.split(','))
  for (const archivo of ['reparto.glb', 'reparto-escritorio.glb', 'reparto-ktx2.glb', 'parada-brazos.glb']) {
    const antes = leerGlb(join(origen, archivo)), g = leerGlb(join(destino, archivo))
    let n = 0
    for (const img of g.json.images) {
      const rider = /^(alejandro|diego)-/.exec(img.name ?? '')?.[1]
      if (!rider || !conservar.has(rider)) continue
      g.vistas[img.bufferView] = antes.vistas[antes.json.images.find((x) => x.name === img.name).bufferView]
      n++
    }
    guardarGlb(join(destino, archivo), g)
    console.log(archivo, n, 'pictures restored as shipped')
  }
  process.exit(0)
}

/** One primitive alone, Draco-compressed. */
// the opening's file as vivo-cortar.mjs encodes it (it has a size budget: tests/vivo-caras.test.mjs); the full cast finer
const CUANTIZAR = (archivo) => (archivo === 'parada-brazos.glb' ? { quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 } : { quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 })
async function comprimir(m, ajustes) {
  const doc = new Document(), buffer = doc.createBuffer()
  const acc = (tipo, array) => doc.createAccessor().setBuffer(buffer).setType(tipo).setArray(array)
  const prim = doc.createPrimitive().setIndices(acc('SCALAR', m.pos.length / 3 < 65536 ? Uint16Array.from(m.idx) : m.idx))
    .setAttribute('POSITION', acc('VEC3', m.pos)).setAttribute('NORMAL', acc('VEC3', m.nor)).setAttribute('TEXCOORD_0', acc('VEC2', m.uv))
    .setAttribute('JOINTS_0', acc('VEC4', m.joints)).setAttribute('WEIGHTS_0', acc('VEC4', m.weights))
  doc.createScene().addChild(doc.createNode('parte').setMesh(doc.createMesh('parte').addPrimitive(prim)))
  await doc.transform(draco({ method: 'edgebreaker', ...ajustes }))
  const b = Buffer.from(await io.writeBinary(doc)), largo = b.readUInt32LE(12)
  const json = JSON.parse(b.subarray(20, 20 + largo).toString()), p = json.meshes[0].primitives[0]
  const v = json.bufferViews[p.extensions[DRACO].bufferView]
  return { json, p, bytes: b.subarray(28 + largo).subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength) }
}

/** For every decoded vertex, the vertex of `m` it came from: the nearest in position among those with its UV. */
function correspondencia(dec, m) {
  const H = 0.0008, rejilla = new Map(), celda = (p, i) => [0, 1, 2].map((c) => Math.floor(p[i * 3 + c] / H))
  for (let i = 0; i < m.pos.length / 3; i++) {
    const k = celda(m.pos, i).join()
    if (!rejilla.has(k)) rejilla.set(k, [])
    rejilla.get(k).push(i)
  }
  let peor = 0
  const de = Int32Array.from({ length: dec.pos.length / 3 }, (_, i) => {
    const c = celda(dec.pos, i)
    let mejor = -1, d = Infinity, err = 0
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) for (const j of rejilla.get([c[0] + a, c[1] + b, c[2] + e].join()) ?? []) {
      const p = Math.hypot(...[0, 1, 2].map((k) => dec.pos[i * 3 + k] - m.pos[j * 3 + k]))
      const u = Math.hypot(dec.uv[i * 2] - m.uv[j * 2], dec.uv[i * 2 + 1] - m.uv[j * 2 + 1])
      const nn = [0, 1, 2].reduce((s, k) => s + dec.nor[i * 3 + k] * m.nor[j * 3 + k], 0)
      const nota = p + u * 0.5 + (1 - nn) * 0.0005
      if (nota < d) { d = nota; mejor = j; err = p }
    }
    if (mejor < 0) throw new Error(`decoded vertex ${i} matches nothing`)
    peor = Math.max(peor, err)
    return mejor
  })
  return { de, peor }
}

const mapas = new Map() // "<file> <mesh>" -> { m, de }
for (const [archivo, nombres] of Object.entries(MALLAS)) {
  const g = leerGlb(join(origen, archivo)), { json, vistas } = g
  for (const nombre of nombres) {
    let m
    try {
      m = Object.fromEntries(Object.entries(TIPOS).map(([k, T]) => [k, crudo(`${base(archivo, nombre)}.nuevo-${k}.bin`, T)]))
    } catch (e) { if (e.code === 'ENOENT') continue; throw e }
    const prim = json.meshes[json.nodes.find((n) => n.name === nombre && n.mesh !== undefined).mesh].primitives[0]
    const { json: fresco, p, bytes } = await comprimir(m, CUANTIZAR(archivo))
    for (const [s, i] of Object.entries(prim.attributes)) json.accessors[i] = fresco.accessors[p.attributes[s]]
    json.accessors[prim.indices] = fresco.accessors[p.indices]
    vistas[prim.extensions[DRACO].bufferView] = bytes
    prim.extensions[DRACO].attributes = p.extensions[DRACO].attributes
  }
  guardarGlb(join(destino, archivo), g)
  for (const nombre of nombres) {
    let m
    try { m = Object.fromEntries(Object.entries(TIPOS).map(([k, T]) => [k, crudo(`${base(archivo, nombre)}.nuevo-${k}.bin`, T)])) } catch { continue }
    const dec = await leerMalla(join(destino, archivo), nombre), { de, peor } = correspondencia(dec, m)
    m.luz = crudo(`${base(archivo, nombre)}.nuevo-luz.bin`, Int32Array)
    m.factor = crudo(`${base(archivo, nombre)}.nuevo-factor.bin`, Float32Array)
    mapas.set(`${archivo} ${nombre}`, { m, de })
    console.log(archivo, nombre, dec.pos.length / 3, 'vertices,', dec.idx.length / 3, 'triangles, worst match mm', (peor * 1000).toFixed(3))
  }
}

// ---- the phone's light: header + per mesh varint index deltas and three planes (gamma green, red - green, blue - green)
for (const [bin, [archivo, prefijo]] of Object.entries(BINS)) {
  const bytes = gunzipSync(readFileSync(join(origen, bin)))
  const lh = bytes.readUInt32LE(0), cab = JSON.parse(bytes.subarray(4, 4 + lh).toString())
  let p = 4 + lh
  const trozos = cab.mesh.map((m) => {
    const ini = p, idx = new Int32Array(m.n)
    let acc = 0
    for (let i = 0; i < m.n; i++) {
      let x = 0, s = 0, b
      do { b = bytes[p++]; x |= (b & 0x7f) << s; s += 7 } while (b & 0x80)
      idx[i] = acc += x
    }
    const planos = bytes.subarray(p, p + 3 * m.n)
    p += 3 * m.n
    const mapa = m.k.startsWith(prefijo) && mapas.get(`${archivo} ${m.k.slice(prefijo.length)}`)
    if (!mapa) return { m, datos: bytes.subarray(ini, p) }
    const rango = new Map([...idx].map((v, k) => [v, k]))
    const nIdx = [], g = [], dr = [], db = []
    mapa.de.forEach((j, i) => {
      const k = rango.get(mapa.m.luz[j])
      if (k === undefined) return
      const f = mapa.m.factor[j] ** (1 / 2.2), gv = planos[k], rv = planos[m.n + k] - 128 + gv, bv = planos[2 * m.n + k] - 128 + gv
      const c = (x) => Math.min(255, Math.max(0, Math.round(x)))
      const gq = c(gv * f)
      nIdx.push(i); g.push(gq); dr.push(c(rv * f - gq + 128)); db.push(c(bv * f - gq + 128))
    })
    const varint = []
    let prev = 0
    for (const i of nIdx) { let d = i - prev; prev = i; while (d >= 0x80) { varint.push((d & 0x7f) | 0x80); d >>= 7 } varint.push(d) }
    const v = mapa.de.length
    console.log(bin, m.k, 'vertices', m.v, '->', v, 'lit', m.n, '->', nIdx.length)
    return { m: { ...m, v, w: v, n: nIdx.length }, datos: Uint8Array.from([...varint, ...g, ...dr, ...db]) }
  })
  const cabeza = Buffer.from(JSON.stringify({ ...cab, mesh: trozos.map((t) => t.m) }))
  const largo = Buffer.alloc(4)
  largo.writeUInt32LE(cabeza.length)
  writeFileSync(join(destino, bin), gzipSync(Buffer.concat([largo, cabeza, ...trozos.map((t) => t.datos)]), { level: 9 }))
}
