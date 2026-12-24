// Smooth normals on the inflatable alien (review V6). Only its compressed bytes change: every other mesh keeps its own, because a
// re-encode reorders vertices and the baked light is keyed by vertex. The alien is lit live, so nothing has to be baked again.
// GT=<gltf-transform deps dir> bun scripts/vivo-suavizar-alien.mjs public/vivo/camion_extras.glb public/vivo/parada-carga.glb
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const req = createRequire(join(process.env.GT ?? '.', 'node_modules', 'x.js'))
const { Document, NodeIO } = req('@gltf-transform/core')
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions')
const { draco } = req('@gltf-transform/functions')
const draco3d = req('draco3dgltf')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule(),
})
const DRACO = 'KHR_draco_mesh_compression'

const leer = (bytes) => {
  const b = Buffer.from(bytes), largo = b.readUInt32LE(12)
  return { json: JSON.parse(b.subarray(20, 20 + largo).toString()), bin: b.subarray(28 + largo) }
}
const vista = ({ json, bin }, i) => {
  const v = json.bufferViews[i]
  return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)
}

/** One normal per position, the faces' weighted by their angle there. */
function suaves(pos, idx) {
  const claves = new Map(), de = new Int32Array(pos.length / 3)
  for (let i = 0; i < de.length; i++) {
    const k = [0, 1, 2].map((c) => Math.round(pos[i * 3 + c] * 1e4)).join()
    if (!claves.has(k)) claves.set(k, claves.size)
    de[i] = claves.get(k)
  }
  const suma = new Float64Array(claves.size * 3)
  const p = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]
  const resta = (a, b) => a.map((x, c) => x - b[c])
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]], v = tri.map(p)
    const a = resta(v[1], v[0]), b = resta(v[2], v[0])
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const l = Math.hypot(...n)
    if (!l) continue
    for (let k = 0; k < 3; k++) {
      const e = resta(v[(k + 1) % 3], v[k]), f = resta(v[(k + 2) % 3], v[k])
      const angulo = Math.acos(Math.max(-1, Math.min(1, (e[0] * f[0] + e[1] * f[1] + e[2] * f[2]) / (Math.hypot(...e) * Math.hypot(...f) || 1))))
      for (let c = 0; c < 3; c++) suma[de[tri[k]] * 3 + c] += n[c] / l * angulo
    }
  }
  const nor = new Float32Array(pos.length)
  for (let i = 0; i < de.length; i++) {
    const s = [0, 1, 2].map((c) => suma[de[i] * 3 + c]), l = Math.hypot(...s) || 1
    for (let c = 0; c < 3; c++) nor[i * 3 + c] = s[c] / l
  }
  return nor
}

for (const destino of process.argv.slice(2)) {
  const origen = await io.read(destino)
  const nodo = origen.getRoot().listNodes().find((x) => x.getName().startsWith('k3_alien'))
  const de = nodo.getMesh().listPrimitives()[0]
  const aparte = new Document()
  const buffer = aparte.createBuffer()
  const copiar = (a, array) => aparte.createAccessor().setBuffer(buffer).setType(a.getType()).setNormalized(a.getNormalized()).setArray(array ?? a.getArray().slice())
  const p = aparte.createPrimitive().setIndices(copiar(de.getIndices()))
  const pos = de.getAttribute('POSITION')
  if (!(pos.getArray() instanceof Float32Array)) throw new Error(`${destino}: quantized positions`)
  for (const s of de.listSemantics()) {
    p.setAttribute(s, s === 'NORMAL' ? copiar(de.getAttribute(s), suaves(pos.getArray(), de.getIndices().getArray())) : copiar(de.getAttribute(s)))
  }
  aparte.createScene().addChild(aparte.createNode(nodo.getName()).setMesh(aparte.createMesh(nodo.getName()).addPrimitive(p)))
  await aparte.transform(draco({ method: 'edgebreaker' }))
  const fresco = leer(await io.writeBinary(aparte))

  const glb = leer(readFileSync(destino))
  const vistas = glb.json.bufferViews.map((_, i) => vista(glb, i))
  const viejo = glb.json.meshes[glb.json.nodes.find((n) => n.name === nodo.getName()).mesh].primitives[0]
  const nuevo = fresco.json.meshes[0].primitives[0]
  const usos = glb.json.meshes.flatMap((m) => m.primitives).flatMap((q) => [q.indices, ...Object.values(q.attributes)])
  const poner = (a, b) => {
    if (usos.filter((u) => u === a).length !== 1) throw new Error(`${destino}: an accessor of the alien is shared`)
    glb.json.accessors[a] = fresco.json.accessors[b]
  }
  poner(viejo.indices, nuevo.indices)
  for (const [s, i] of Object.entries(viejo.attributes)) poner(i, nuevo.attributes[s])
  vistas[viejo.extensions[DRACO].bufferView] = vista(fresco, nuevo.extensions[DRACO].bufferView)
  viejo.extensions[DRACO].attributes = nuevo.extensions[DRACO].attributes

  const trozos = []
  let largo = 0
  vistas.forEach((v, i) => {
    Object.assign(glb.json.bufferViews[i], { byteOffset: largo, byteLength: v.length })
    trozos.push(v, Buffer.alloc((4 - (v.length % 4)) % 4))
    largo += v.length + ((4 - (v.length % 4)) % 4)
  })
  glb.json.buffers[0].byteLength = largo
  let json = Buffer.from(JSON.stringify(glb.json))
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)])
  const cabecera = (...n) => Buffer.from(Uint32Array.from(n).buffer)
  const salida = Buffer.concat([cabecera(0x46546c67, 2, 28 + json.length + largo), cabecera(json.length, 0x4e4f534a), json, cabecera(largo, 0x004e4942), ...trozos])
  console.log(destino, readFileSync(destino).length, '->', salida.length, 'bytes')
  writeFileSync(destino, salida)
}
