// Cut the optimized source assets into the live rail's GLBs.
// GT=<gltf-transform deps dir> bun scripts/vivo-cortar.mjs [public/vivo]
import { createRequire } from 'node:module'
import { join } from 'node:path'

const req = createRequire(join(process.env.GT ?? '.', 'node_modules', 'x.js'))
const { NodeIO } = req('@gltf-transform/core')
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions')
const { compactPrimitive, prune, dedup, draco } = req('@gltf-transform/functions')
const draco3d = req('draco3dgltf')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule(),
})
const dir = process.argv[2] ?? 'public/vivo'
const abrir = (n) => io.read(join(dir, n + '.glb'))
const camion = (doc) => doc.getRoot().listNodes().find((n) => n.getName() === 'camion')

async function guardar(doc, n) {
  // Keep the opaque pass single. The source's WebP atlases are already sized.
  for (const e of doc.getRoot().listExtensionsUsed()) if (/transmission|clearcoat/.test(e.extensionName)) e.dispose()
  await doc.transform(prune(), dedup(), draco({ method: 'edgebreaker', quantizePosition: 14, quantizeNormal: 8 }))
  await io.write(join(dir, n + '.glb'), doc)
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
function cabina(p, ...vertices) {
  const pos = p.getAttribute('POSITION')
  const points = vertices.map((i) => pos.getElement(i, []))
  return [[0.82, 2.62], [0.95, 1.98], [-1.72, 1.45]].every(([min, max], axis) =>
    points.some((v) => v[axis] >= min) && points.some((v) => v[axis] <= max))
}

for (const interior of [true, false]) {
  const doc = await abrir('escena')
  const carro = camion(doc)
  for (const scene of doc.getRoot().listScenes()) {
    for (const root of scene.listChildren()) if (root !== carro) root.traverse((n) => n.dispose())
  }
  for (const n of carro.listChildren()) {
    const name = n.getName()
    if (/^g63_/.test(name)) cortar(doc, n, (p, a, b, c) => cabina(p, a, b, c) === interior)
    else if (interior ? name !== 'vest_flecos' && !/^k5_bebida/.test(name) : !/^vest_(banderin|emblema|fresa)$/.test(name)) {
      n.traverse((h) => h.dispose())
    }
  }
  await guardar(doc, interior ? 'parada-cabina' : 'parada-carroceria')
}

const carga = await abrir('camion_extras')
for (const n of camion(carga).listChildren()) if (/^(rack_|rueda)/.test(n.getName())) n.dispose()
await guardar(carga, 'parada-carga')

const brazos = await abrir('reparto')
for (const rig of camion(brazos).listChildren()) {
  if (!/^(manager|hector)_/.test(rig.getName())) {
    rig.traverse((n) => n.dispose())
    continue
  }
  for (const n of rig.listChildren().filter((h) => h.getMesh())) {
    if (/_decal_/.test(n.getName())) { n.dispose(); continue }
    const joints = n.getSkin().listJoints().map((j) => /(?:Shoulder|Arm|Hand)/.test(j.getName()))
    cortar(brazos, n, (p, a, b, c) => {
      const j = p.getAttribute('JOINTS_0'), w = p.getAttribute('WEIGHTS_0')
      return [a, b, c].filter((i) => j.getElement(i, []).reduce((sum, bone, k) =>
        sum + (joints[bone] ? w.getElement(i, [])[k] : 0), 0) >= 0.5).length >= 2
    })
  }
}
for (const a of brazos.getRoot().listAnimations()) if (!/^(manager|hector)/i.test(a.getName())) a.dispose()
await guardar(brazos, 'parada-brazos')
