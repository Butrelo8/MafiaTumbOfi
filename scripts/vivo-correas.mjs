// Splices the straps and the softened net of blender/g63_correas.py into camion_extras.glb. Only carga_red and carga_red_alien change: every other
// mesh keeps its compressed bytes, because a re-encode reorders vertices and the baked light is keyed by vertex.
// Then recut the cargo stop (scripts/vivo-cortar.mjs --cargo-only) and bake its light again (the two meshes have new vertices).
// GT=<gltf-transform deps dir> bun scripts/vivo-correas.mjs <correas.glb> [public/vivo]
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
const NOMBRES = ['carga_red', 'carga_red_alien']

const leer = (bytes) => {
  const b = Buffer.from(bytes), largo = b.readUInt32LE(12)
  return { json: JSON.parse(b.subarray(20, 20 + largo).toString()), bin: b.subarray(28 + largo) }
}
const vista = ({ json, bin }, i) => {
  const v = json.bufferViews[i]
  return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)
}
const primitiva = (json, nombre) => {
  const n = json.nodes.find((x) => x.name === nombre)
  if (n?.mesh === undefined || json.meshes[n.mesh].primitives.length !== 1) throw new Error(`${nombre}: expected one node with one primitive`)
  if (n.translation || n.rotation || n.scale || n.matrix) throw new Error(`${nombre}: the node is not at the origin`)
  return json.meshes[n.mesh].primitives[0]
}

const [nuevo, dir = 'public/vivo'] = process.argv.slice(2)
const destino = join(dir, 'camion_extras.glb')

// the two new meshes alone, compressed
const origen = await io.read(nuevo)
const aparte = new Document()
const buffer = aparte.createBuffer()
const escena = aparte.createScene()
for (const nombre of NOMBRES) {
  const de = origen.getRoot().listNodes().find((x) => x.getName() === nombre)?.getMesh()?.listPrimitives()[0]
  if (!de) throw new Error(`${nombre}: missing in ${nuevo}`)
  const copiar = (a) => aparte.createAccessor().setBuffer(buffer).setType(a.getType()).setNormalized(a.getNormalized()).setArray(a.getArray().slice())
  const p = aparte.createPrimitive().setIndices(copiar(de.getIndices()))
  for (const s of ['POSITION', 'NORMAL', ...(nombre === 'carga_red_alien' ? ['COLOR_0'] : [])]) {
    if (!de.getAttribute(s)) throw new Error(`${nombre}: ${s} missing in ${nuevo}`)
    p.setAttribute(s, copiar(de.getAttribute(s)))
  }
  escena.addChild(aparte.createNode(nombre).setMesh(aparte.createMesh(nombre).addPrimitive(p)))
}
await aparte.transform(draco({ method: 'edgebreaker' }))
const fresco = leer(await io.writeBinary(aparte))

const glb = leer(readFileSync(destino))
const vistas = glb.json.bufferViews.map((_, i) => vista(glb, i))
const usos = glb.json.meshes.flatMap((m) => m.primitives).flatMap((p) => [p.indices, ...Object.values(p.attributes)])
for (const nombre of NOMBRES) {
  const p = primitiva(glb.json, nombre), q = primitiva(fresco.json, nombre)
  const ponerAccesor = (viejo, nuevoI) => {
    const a = fresco.json.accessors[nuevoI]
    if (viejo === undefined) return glb.json.accessors.push(a) - 1
    if (usos.filter((u) => u === viejo).length !== 1) throw new Error(`${nombre}: an accessor is shared with another mesh`)
    glb.json.accessors[viejo] = a
    return viejo
  }
  p.indices = ponerAccesor(p.indices, q.indices)
  p.attributes = Object.fromEntries(Object.entries(q.attributes).map(([s, i]) => [s, ponerAccesor(p.attributes[s], i)]))
  const ext = q.extensions[DRACO]
  vistas[p.extensions[DRACO].bufferView] = vista(fresco, ext.bufferView)
  p.extensions[DRACO].attributes = ext.attributes
  // the strap's colour is in its vertices
  if (nombre === 'carga_red_alien') Object.assign(glb.json.materials[p.material].pbrMetallicRoughness, { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.9, metallicFactor: 0 })
}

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
writeFileSync(destino, Buffer.concat([cabecera(0x46546c67, 2, 28 + json.length + largo), cabecera(json.length, 0x4e4f534a), json, cabecera(largo, 0x004e4942), ...trozos]))
console.log(destino, 'carga_red + carga_red_alien replaced')
