// bun volcar.mjs <repo> <outdir>: the four live cast bodies as raw arrays (bind pose), for Blender.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const req = createRequire('/home/black/projects/scratch-blender-skills/node_modules/x.js')
const { NodeIO } = req('@gltf-transform/core'); const { ALL_EXTENSIONS } = req('@gltf-transform/extensions')
const draco3d = req('draco3dgltf'); const sharp = req('sharp')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() })
const [repo, out] = process.argv.slice(2)
const doc = await io.read(repo + '/public/vivo/reparto.glb')
for (const quien of ['alejandro', 'diego', 'hector', 'manager']) {
  const n = doc.getRoot().listNodes().find((x) => x.getName() === quien + '_v5')
  const p = n.getMesh().listPrimitives()[0], cuenta = p.getAttribute('POSITION').getCount()
  const leer = (a, k) => { const o = new Float32Array(cuenta * k), v = []; for (let i = 0; i < cuenta; i++) o.set(p.getAttribute(a).getElement(i, v).slice(0, k), i * k); return o }
  const huesos = n.getSkin().listJoints().map((j) => j.getName())
  const J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'), a = [], w = []
  const parte = new Uint8Array(cuenta) // 1 head/neck, 2 left hand, 3 right hand, 0 body
  for (let i = 0; i < cuenta; i++) {
    J.getElement(i, a); W.getElement(i, w)
    let k = 0; for (let j = 1; j < 4; j++) if (w[j] > w[k]) k = j
    const h = huesos[a[k]]
    parte[i] = /(Head|Neck|HeadTop_End)$/.test(h) ? 1 : /LeftHand[A-Za-z]*\d?$/.test(h) ? 2 : /RightHand[A-Za-z]*\d?$/.test(h) ? 3 : 0
  }
  const f = (nombre, arr) => writeFileSync(`${out}/${quien}-${nombre}.bin`, Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength))
  f('pos', leer('POSITION', 3)); f('nor', leer('NORMAL', 3)); f('uv', leer('TEXCOORD_0', 2)); f('idx', Uint32Array.from(p.getIndices().getArray())); f('parte', parte)
  await sharp(Buffer.from(p.getMaterial().getBaseColorTexture().getImage())).png().toFile(`${out}/${quien}-live512.png`)
  console.log(quien, cuenta, huesos.length)
}
