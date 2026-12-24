// Splices the inflatable alien of scripts/vivo-inflable.py into camion_extras.glb and parada-carga.glb. Only its compressed mesh and its
// texture change: every other mesh keeps its own bytes, because a re-encode reorders vertices and the baked light is keyed by vertex.
// The alien is lit live, so nothing has to be baked again.
// GT=<gltf-transform deps dir> bun scripts/vivo-inflable.mjs <dir with inflable.*> public/vivo/camion_extras.glb public/vivo/parada-carga.glb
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
/** Glossy vinyl, a little rougher than the shipped 0.12: that sharp a mirror read as wet plastic. */
const RUGOSIDAD = 0.22

const leer = (bytes) => {
  const b = Buffer.from(bytes), largo = b.readUInt32LE(12)
  return { json: JSON.parse(b.subarray(20, 20 + largo).toString()), bin: b.subarray(28 + largo) }
}
const vista = ({ json, bin }, i) => {
  const v = json.bufferViews[i]
  return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)
}

const [dir, ...destinos] = process.argv.slice(2)
const crudo = (nombre, Tipo) => { const b = readFileSync(join(dir, `inflable.${nombre}`)); return new Tipo(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const aparte = new Document()
const buffer = aparte.createBuffer()
const acc = (tipo, array) => aparte.createAccessor().setBuffer(buffer).setType(tipo).setArray(array)
const prim = aparte.createPrimitive().setIndices(acc('SCALAR', Uint16Array.from(crudo('idx.u32', Uint32Array))))
  .setAttribute('POSITION', acc('VEC3', crudo('POSITION.f32', Float32Array)))
  .setAttribute('NORMAL', acc('VEC3', crudo('NORMAL.f32', Float32Array)))
  .setAttribute('TEXCOORD_0', acc('VEC2', crudo('TEXCOORD_0.f32', Float32Array)))
aparte.createScene().addChild(aparte.createNode('inflable').setMesh(aparte.createMesh('inflable').addPrimitive(prim)))
await aparte.transform(draco({ method: 'edgebreaker' }))
const fresco = leer(await io.writeBinary(aparte))
const nuevo = fresco.json.meshes[0].primitives[0]
const textura = readFileSync(join(dir, 'inflable.webp'))

for (const destino of destinos) {
  const glb = leer(readFileSync(destino))
  const vistas = glb.json.bufferViews.map((_, i) => vista(glb, i))
  const nodo = glb.json.nodes.find((n) => n.name?.startsWith('k3_alien'))
  const viejo = glb.json.meshes[nodo.mesh].primitives[0]
  const usos = glb.json.meshes.flatMap((m) => m.primitives).flatMap((q) => [q.indices, ...Object.values(q.attributes)])
  const poner = (a, b) => {
    if (usos.filter((u) => u === a).length !== 1) throw new Error(`${destino}: an accessor of the alien is shared`)
    glb.json.accessors[a] = fresco.json.accessors[b]
  }
  poner(viejo.indices, nuevo.indices)
  for (const [s, i] of Object.entries(viejo.attributes)) poner(i, nuevo.attributes[s])
  vistas[viejo.extensions[DRACO].bufferView] = vista(fresco, nuevo.extensions[DRACO].bufferView)
  viejo.extensions[DRACO].attributes = nuevo.extensions[DRACO].attributes

  const material = glb.json.materials[viejo.material]
  material.pbrMetallicRoughness.roughnessFactor = RUGOSIDAD
  const t = glb.json.textures[material.pbrMetallicRoughness.baseColorTexture.index]
  const imagen = t.extensions?.EXT_texture_webp?.source ?? t.source
  if (glb.json.textures.filter((x) => (x.extensions?.EXT_texture_webp?.source ?? x.source) === imagen).length !== 1
    || glb.json.images[imagen].mimeType !== 'image/webp') throw new Error(`${destino}: the alien's picture is shared or not webp`)
  vistas[glb.json.images[imagen].bufferView] = textura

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
