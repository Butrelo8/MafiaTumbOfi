// Cut the optimized source assets into the live rail's GLBs.
// GT=<gltf-transform deps dir> bun scripts/vivo-cortar.mjs [public/vivo] [--cargo-only | --fresa-only]
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { TorusGeometry } from 'three'
import { pruneGlbNodes } from './prune-glb-nodes.mjs'

const req = createRequire(join(process.env.GT ?? '.', 'node_modules', 'x.js'))
const { NodeIO } = req('@gltf-transform/core')
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions')
const { compactPrimitive, prune, dedup, draco } = req('@gltf-transform/functions')
const { MeshoptSimplifier } = req('meshoptimizer')
const draco3d = req('draco3dgltf')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule(),
})
const dir = process.argv[2] ?? 'public/vivo'
const cargoOnly = process.argv.includes('--cargo-only'), fresaOnly = process.argv.includes('--fresa-only')
const abrir = (n) => io.read(join(dir, n + '.glb'))
const camion = (doc) => doc.getRoot().listNodes().find((n) => n.getName() === 'camion')

async function guardar(doc, n, podarNodos = false) {
  // Keep the opaque pass single. The source's WebP atlases are already sized.
  for (const e of doc.getRoot().listExtensionsUsed()) if (/transmission|clearcoat/.test(e.extensionName)) e.dispose()
  await doc.transform(prune(), dedup(), draco({ method: 'edgebreaker', quantizePosition: 14, quantizeNormal: 8 }))
  const path = join(dir, n + '.glb')
  await io.write(path, doc)
  if (podarNodos) writeFileSync(path, pruneGlbNodes(readFileSync(path)))
}

function cortar(doc, node, incluir) {
  const mesh = node.getMesh()
  for (const p of mesh.listPrimitives()) {
    const indices = p.getIndices()
    const a = indices.getArray()
    const quedan = []
    for (let i = 0; i < a.length; i += 3) {
      if (incluir(p, a[i], a[i + 1], a[i + 2])) quedan.push(a[i], a[i + 1], a[i + 2])
    }
    if (!quedan.length) p.dispose()
    else if (quedan.length < a.length) {
      p.setIndices(doc.createAccessor().setBuffer(indices.getBuffer()).setArray(new a.constructor(quedan)))
      compactPrimitive(p)
    }
  }
  if (!mesh.listPrimitives().length) node.dispose()
}

// Use the volume shared by the console and windshield views, in glTF axes.
// Keep any face touching the volume so large surfaces still cover the edges.
function cabina(p, minY, ...vertices) {
  const pos = p.getAttribute('POSITION')
  const points = vertices.map((i) => pos.getElement(i, []))
  return [[0.82, 2.62], [minY, 1.98], [-1.72, 1.45]].every(([min, max], axis) =>
    points.some((v) => v[axis] >= min) && points.some((v) => v[axis] <= max))
}

// The strawberry again, on its own: it hangs in stop 1's view, and the exterior that carries it streams after the first frame.
if (!cargoOnly) {
  const doc = await abrir('escena')
  const carro = camion(doc)
  for (const scene of doc.getRoot().listScenes()) {
    for (const root of scene.listChildren()) if (root !== carro) root.traverse((n) => n.dispose())
  }
  for (const n of carro.listChildren()) if (n.getName() !== 'vest_fresa') n.traverse((h) => h.dispose())
  await guardar(doc, 'parada-fresa', true)
}
if (fresaOnly) process.exit(0)

if (!cargoOnly) {
  for (const interior of [true, false]) {
    const doc = await abrir('escena')
    const carro = camion(doc)
    for (const scene of doc.getRoot().listScenes()) {
      for (const root of scene.listChildren()) if (root !== carro) root.traverse((n) => n.dispose())
    }
    for (const n of carro.listChildren()) {
      const name = n.getName()
      if (/^g63_/.test(name)) cortar(doc, n, (p, a, b, c) => cabina(p, /^(g63_carpaint|g63_pinza)$/.test(name) ? 0.95 : 0.0, a, b, c) === interior)
      else if (interior ? name !== 'vest_flecos' && !/^k5_bebida/.test(name) : !/^vest_(banderin|emblema|fresa)$/.test(name)) {
        n.traverse((h) => h.dispose())
      }
    }
    await guardar(doc, interior ? 'parada-cabina' : 'parada-carroceria', interior)
  }
}

const carga = await abrir('camion_extras')
const dona = camion(carga).listChildren().find((n) => n.getName() === 'k3_dona.004')
const geometriaDona = new TorusGeometry(0.30, 0.122, 12, 48).rotateX(-Math.PI / 2)
const donaPrimitiva = dona.getMesh().listPrimitives()[0]
donaPrimitiva
  .setIndices(carga.createAccessor().setType('SCALAR').setArray(geometriaDona.index.array))
  .setAttribute('POSITION', carga.createAccessor().setType('VEC3').setArray(geometriaDona.attributes.position.array))
  .setAttribute('NORMAL', carga.createAccessor().setType('VEC3').setArray(geometriaDona.attributes.normal.array))
  .setAttribute('TEXCOORD_0', carga.createAccessor().setType('VEC2').setArray(geometriaDona.attributes.uv.array))
for (const n of camion(carga).listChildren()) if (/^rueda[01]/.test(n.getName())) n.dispose()
await guardar(carga, 'parada-carga')
if (cargoOnly) process.exit(0)

// The opening cast: the animated arms at full detail (their per-vertex bake in cabina-horno-p.bin is keyed to these exact meshes), plus every
// rider's simplified body under `<rig>_cuerpo` (ticket 31), so the first frame already shows heads, caps, shoulders, torsos and the rear riders.
// Same skeleton, same clips: when the detailed cast replaces it at the current animation time the pose is identical, only the detail changes.
// SIL_TRIS and SIL_CABEZA = triangles kept per rider body and head (the full body is ~145 k, its head ~36 k).
await MeshoptSimplifier.ready
const SIL_TRIS = Number(process.env.SIL_TRIS ?? 1500) // everything below the head
const SIL_CABEZA = Number(process.env.SIL_CABEZA ?? 1500) // heads and caps in the opening cut
// Attribute-aware: the atlas UVs weigh in (position-only collapse smears the texture across its seams), and the vertices that touch the
// full-detail arms (`fijas`, as position keys) stay put, so the body meets the arms edge to edge. The head (triangles weighted >= 0.5 to
// the Head bone, two vertices of three) is simplified apart from the rest, with the vertices on their shared edge locked.
const UV_PESO = Number(process.env.SIL_UV ?? 4)
const clave = (v) => v.join(',')
const simplificar = (mesh, fijas, hueso) => {
  for (const p of mesh.listPrimitives()) {
    const pos = p.getAttribute('POSITION'), uv = p.getAttribute('TEXCOORD_0'), j = p.getAttribute('JOINTS_0'), w = p.getAttribute('WEIGHTS_0')
    const P = Float32Array.from(pos.getArray()), A = Float32Array.from(uv.getArray()), I = p.getIndices().getArray()
    const llaves = Array.from({ length: pos.getCount() }, (_, i) => clave(pos.getElement(i, [])))
    const enCabeza = (i) => j.getElement(i, []).reduce((sum, bone, k) => sum + (hueso[bone] ? w.getElement(i, [])[k] : 0), 0) >= 0.5
    const partes = [[], []] // 0: head, 1: rest
    for (let t = 0; t < I.length; t += 3) partes[[I[t], I[t + 1], I[t + 2]].filter(enCabeza).length >= 2 ? 0 : 1].push(I[t], I[t + 1], I[t + 2])
    const resto = new Set(partes[1].map((i) => llaves[i]))
    const bordes = new Set(partes[0].map((i) => llaves[i]).filter((k) => resto.has(k)))
    const salida = []
    partes.forEach((idx, k) => {
      if (!idx.length) return
      const bloqueo = new Uint8Array(pos.getCount())
      for (let i = 0; i < bloqueo.length; i++) bloqueo[i] = fijas.has(llaves[i]) || bordes.has(llaves[i]) ? 1 : 0
      const [indices] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(idx), P, 3, A, 2, [UV_PESO, UV_PESO], bloqueo, (k ? SIL_TRIS : SIL_CABEZA) * 3, 1)
      salida.push(...indices)
    })
    p.setIndices(p.getIndices().clone().setArray(Uint32Array.from(salida)))
    compactPrimitive(p)
  }
}
// a second node over the same skin and attributes, to be cut differently
const duplicar = (doc, n) => {
  const copia = doc.createMesh(n.getMesh().getName())
  for (const p of n.getMesh().listPrimitives()) copia.addPrimitive(p.clone())
  const c = doc.createNode(n.getName()).setMesh(copia).setSkin(n.getSkin())
  n.getParentNode().addChild(c)
  return c
}
const brazos = await abrir('reparto')
for (const rig of camion(brazos).listChildren()) {
  if (!/^(manager|hector|diego|alejandro)_/.test(rig.getName())) {
    rig.traverse((n) => n.dispose())
    continue
  }
  const delante = /^(manager|hector)_/.test(rig.getName())
  for (const n of rig.listChildren().filter((h) => h.getMesh())) {
    if (/_decal_/.test(n.getName())) { n.dispose(); continue }
    const joints = n.getSkin().listJoints().map((j) => /(?:Shoulder|Arm|Hand)/.test(j.getName()))
    const brazo = (p, a, b, c) => {
      const j = p.getAttribute('JOINTS_0'), w = p.getAttribute('WEIGHTS_0')
      return [a, b, c].filter((i) => j.getElement(i, []).reduce((sum, bone, k) =>
        sum + (joints[bone] ? w.getElement(i, [])[k] : 0), 0) >= 0.5).length >= 2
    }
    // the body is the triangles the arm cut leaves out, on its own node and mesh over the same skin
    const cuerpo = delante ? duplicar(brazos, n) : n
    if (delante) {
      cortar(brazos, n, (p, a, b, c) => brazo(p, a, b, c))
      cortar(brazos, cuerpo, (p, a, b, c) => !brazo(p, a, b, c))
    }
    cuerpo.setName(n.getName() + '_cuerpo')
    const fijas = new Set()
    if (delante) for (const q of n.getMesh().listPrimitives()) for (let i = 0; i < q.getAttribute('POSITION').getCount(); i++) fijas.add(clave(q.getAttribute('POSITION').getElement(i, [])))
    simplificar(cuerpo.getMesh(), fijas, n.getSkin().listJoints().map((h) => /Head/.test(h.getName())))
  }
}
await guardar(brazos, 'parada-brazos')
