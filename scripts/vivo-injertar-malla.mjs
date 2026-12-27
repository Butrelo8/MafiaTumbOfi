// Splices rebuilt meshes (scripts/vivo-inflable.py, scripts/vivo-maleta.py) into shipped GLBs. Only the named primitives and their
// pictures change: every other mesh keeps its compressed bytes, because a re-encode reorders vertices and the baked light is keyed by
// vertex. None of the spliced parts is baked (they are lit live).
// GT=<gltf-transform deps dir> bun scripts/vivo-injertar-malla.mjs <dir with injerto.json> public/vivo/parada-carga.glb [more.glb]
//
// injerto.json: {partes: [{nodo, material?, nuevo?, datos, mapas?: {base, orm}, sin?: ['normalTexture'], rugosidad?, quitar?}]}. `nodo` is a node name prefix,
// `nuevo` a glTF material: the node's primitive of that name, added when the node does not have it yet; `quitar` takes it out instead;
// `datos` the prefix of <datos>.{POSITION,NORMAL}.f32, .idx.u32 and, if the mesh has them, .TEXCOORD_0.f32 and .COLOR_0.f32 (node coordinates). A part whose node is not in a GLB is skipped.
import { createRequire } from 'node:module'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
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
/** A 1x1 picture for a map that no material reads any more: the file keeps its image list, at 34 bytes. */
const VACIA = Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64')

const leer = (bytes) => {
  const b = Buffer.from(bytes), largo = b.readUInt32LE(12)
  return { json: JSON.parse(b.subarray(20, 20 + largo).toString()), bin: b.subarray(28 + largo) }
}

const [dir, ...destinos] = process.argv.slice(2)
const { partes } = JSON.parse(readFileSync(join(dir, 'injerto.json'), 'utf8'))
const crudo = (nombre, Tipo) => { const b = readFileSync(join(dir, nombre)); return new Tipo(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }

/** One part alone, Draco-compressed. */
async function comprimir(datos) {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const acc = (tipo, array) => doc.createAccessor().setBuffer(buffer).setType(tipo).setArray(array)
  const posiciones = crudo(`${datos}.POSITION.f32`, Float32Array), indices = crudo(`${datos}.idx.u32`, Uint32Array)
  const prim = doc.createPrimitive().setIndices(acc('SCALAR', posiciones.length / 3 < 65536 ? Uint16Array.from(indices) : indices))
    .setAttribute('POSITION', acc('VEC3', posiciones))
    .setAttribute('NORMAL', acc('VEC3', crudo(`${datos}.NORMAL.f32`, Float32Array)))
  if (existsSync(join(dir, `${datos}.TEXCOORD_0.f32`))) prim.setAttribute('TEXCOORD_0', acc('VEC2', crudo(`${datos}.TEXCOORD_0.f32`, Float32Array)))
  if (existsSync(join(dir, `${datos}.COLOR_0.f32`))) {
    const color = crudo(`${datos}.COLOR_0.f32`, Float32Array)
    prim.setAttribute('COLOR_0', acc(color.length / (posiciones.length / 3) === 4 ? 'VEC4' : 'VEC3', color))
  }
  doc.createScene().addChild(doc.createNode('parte').setMesh(doc.createMesh('parte').addPrimitive(prim)))
  await doc.transform(draco({ method: 'edgebreaker' }))
  const fresco = leer(await io.writeBinary(doc))
  const p = fresco.json.meshes[0].primitives[0], v = fresco.json.bufferViews[p.extensions[DRACO].bufferView]
  return { fresco: fresco.json, p, bytes: fresco.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength) }
}
const hechas = new Map()

for (const destino of destinos) {
  const antes = readFileSync(destino)
  const { json, bin } = leer(antes)
  const vistas = json.bufferViews.map((v) => bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength))
  let puestas = 0
  const puestos = new Map()
  for (const parte of partes) {
    const nodo = (json.nodes.find((n) => n.name === parte.nodo && n.mesh !== undefined) ?? json.nodes.find((n) => n.name?.startsWith(parte.nodo) && n.mesh !== undefined))
    if (!nodo) continue
    const material_ = parte.material ?? parte.nuevo?.name
    let prim = json.meshes[nodo.mesh].primitives.find((q) => !material_ || json.materials[q.material].name === material_)
    if (parte.quitar) {
      if (prim) { json.meshes[nodo.mesh].primitives.splice(json.meshes[nodo.mesh].primitives.indexOf(prim), 1); puestas++ }
      continue
    }
    if (!prim && parte.nuevo) {
      json.meshes[nodo.mesh].primitives.push(prim = { material: json.materials.push(parte.nuevo) - 1, mode: 4, attributes: {}, extensions: { [DRACO]: { attributes: {} } } })
      if (parte.nuevo.extensions) json.extensionsUsed = [...new Set([...json.extensionsUsed, ...Object.keys(parte.nuevo.extensions)])]
    }
    if (!prim) throw new Error(`${destino}: ${parte.nodo} has no ${parte.material} primitive`)
    if (!hechas.has(parte.datos)) hechas.set(parte.datos, await comprimir(parte.datos))
    const { fresco, p, bytes } = hechas.get(parte.datos)
    // new accessors and a new view (the old ones may be shared, and whatever nothing names is dropped below); two parts with the same
    // data, the two cases, share them: one copy in the file
    if (!puestos.has(parte.datos)) {
      const acceso = (i) => json.accessors.push(structuredClone(fresco.accessors[i])) - 1
      puestos.set(parte.datos, {
        indices: acceso(p.indices), attributes: Object.entries(p.attributes).map(([s, i]) => [s, acceso(i)]),
        vista: json.bufferViews.push({ buffer: 0 }) - 1,
      })
      vistas.push(bytes)
    }
    const puesto = puestos.get(parte.datos)
    prim.indices = puesto.indices
    prim.attributes = Object.fromEntries(puesto.attributes)
    prim.extensions[DRACO] = { bufferView: puesto.vista, attributes: { ...p.extensions[DRACO].attributes } }
    const material = json.materials[prim.material]
    const imagen = (ref) => {
      const t = json.textures[ref.index]
      return json.images[t.extensions?.EXT_texture_webp?.source ?? t.source]
    }
    for (const [mapa, archivo] of Object.entries(parte.mapas ?? {})) {
      const ref = mapa === 'base' ? material.pbrMetallicRoughness.baseColorTexture : material.pbrMetallicRoughness.metallicRoughnessTexture
      const img = imagen(ref)
      if (img.mimeType !== 'image/webp') throw new Error(`${destino}: ${parte.nodo} ${mapa} is not webp`)
      vistas[img.bufferView] = readFileSync(join(dir, archivo))
    }
    for (const sin of parte.sin ?? []) if (material[sin]) { vistas[imagen(material[sin]).bufferView] = VACIA; delete material[sin] }
    if (parte.rugosidad !== undefined) material.pbrMetallicRoughness.roughnessFactor = parte.rugosidad
    puestas++
  }

  // drop the accessors and views nothing names any more
  const prims = json.meshes.flatMap((m) => m.primitives)
  if (json.skins || json.animations) throw new Error(`${destino}: skins or animations are not handled`)
  const compactar = (lista, usados) => {
    const nuevo = new Map(), quedan = []
    lista.forEach((x, i) => { if (usados.has(i)) { nuevo.set(i, quedan.length); quedan.push(x) } })
    return [nuevo, quedan]
  }
  const [deAcc, accs] = compactar(json.accessors, new Set(prims.flatMap((p) => [p.indices, ...Object.values(p.attributes), ...(p.targets ?? []).flatMap((t) => Object.values(t))])))
  json.accessors = accs
  for (const p of prims) {
    p.indices = deAcc.get(p.indices)
    for (const s of Object.keys(p.attributes)) p.attributes[s] = deAcc.get(p.attributes[s])
    for (const t of p.targets ?? []) for (const s of Object.keys(t)) t[s] = deAcc.get(t[s])
  }
  const conVista = [...(json.images ?? []), ...json.accessors.filter((a) => a.bufferView !== undefined), ...json.accessors.flatMap((a) => (a.sparse ? [a.sparse.indices, a.sparse.values] : [])), ...prims.map((p) => p.extensions?.[DRACO]).filter(Boolean)]
  const [deVista, quedan] = compactar(json.bufferViews.map((v, i) => [v, vistas[i]]), new Set(conVista.map((x) => x.bufferView)))
  for (const x of conVista) x.bufferView = deVista.get(x.bufferView)

  const trozos = []
  let largo = 0
  json.bufferViews = quedan.map(([v, datos]) => {
    const vista = { ...v, byteOffset: largo, byteLength: datos.length }
    const relleno = (4 - (datos.length % 4)) % 4
    trozos.push(datos, Buffer.alloc(relleno))
    largo += datos.length + relleno
    return vista
  })
  json.buffers[0].byteLength = largo
  let texto = Buffer.from(JSON.stringify(json))
  texto = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 0x20)])
  const cabecera = (...n) => Buffer.from(Uint32Array.from(n).buffer)
  const salida = Buffer.concat([cabecera(0x46546c67, 2, 28 + texto.length + largo), cabecera(texto.length, 0x4e4f534a), texto, cabecera(largo, 0x004e4942), ...trozos])
  writeFileSync(destino, salida)
  console.log(destino, puestas, 'parts,', antes.length, '->', salida.length, 'bytes')
}
