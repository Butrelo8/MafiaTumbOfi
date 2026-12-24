// GT=<dir with @gltf-transform and draco3dgltf> bun scripts/vivo-volcar.mjs <glb> <node prefix> <out dir>: positions, normals, uvs, indices as raw arrays, textures as files
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const req = createRequire(join(process.env.GT, 'node_modules', 'x.js'))
const { NodeIO } = req('@gltf-transform/core')
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions')
const draco3d = req('draco3dgltf')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule() })
const [glb, prefix, out] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const doc = await io.read(glb)
for (const n of doc.getRoot().listNodes()) {
  if (!n.getName().startsWith(prefix) || !n.getMesh()) continue
  n.getMesh().listPrimitives().forEach((p, i) => {
    const b = `${out}/${n.getName()}-${i}`
    for (const s of p.listSemantics()) { const a = p.getAttribute(s); writeFileSync(`${b}.${s}.f32`, Buffer.from(Float32Array.from({ length: a.getCount() * a.getElementSize() }, (_, k) => a.getElement(Math.floor(k / a.getElementSize()), [])[k % a.getElementSize()]).buffer)) }
    writeFileSync(`${b}.idx.u32`, Buffer.from(Uint32Array.from(p.getIndices().getArray()).buffer))
    const m = p.getMaterial()
    for (const [t, k] of [[m.getBaseColorTexture(), 'base'], [m.getNormalTexture(), 'normal'], [m.getMetallicRoughnessTexture(), 'orm']]) if (t) writeFileSync(`${b}.${k}.${t.getMimeType().split('/')[1]}`, t.getImage())
    console.log(n.getName(), i, m.getName(), n.getTranslation(), n.getRotation(), n.getScale())
  })
}
