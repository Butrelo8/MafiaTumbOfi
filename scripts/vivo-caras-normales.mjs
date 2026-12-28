// Smooth skin on the desktop cast. The live heads' vertex normals carry the generated mesh's ripples: patches on cheeks and foreheads and
// bright grit where an eyelid meets the eye. On skin, and a few vertices round it (eye and brow edges), the normals become the ones
// scripts/lib/normales-filtradas.mjs gets from the geometry itself; cap, hair and clothes keep the shipped ones. No vertex moves.
// Only the two desktop files: phones draw the cast unlit, and their baked light is keyed to reparto.glb's exact vertices.
//   GT=<dir with @gltf-transform, draco3dgltf, sharp> bun scripts/vivo-caras-normales.mjs [public/vivo] [<work folder>/mallas]
// Run it again after scripts/vivo-banda-empaquetar.mjs, which copies the phone file's geometry back over these two.
// With `mallas` (detalle_piezas.py's output), skin that was pushed back under a rebuilt eye is shaded as where it was: without it
// the push shows as a dent on the cheeks, temples and the bridge of the nose.
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { normalesFiltradas } from './lib/normales-filtradas.mjs'

const req = createRequire(join(process.env.GT ?? '.', 'node_modules', 'x.js'))
const { NodeIO } = req('@gltf-transform/core')
const { ALL_EXTENSIONS, KHRDracoMeshCompression } = req('@gltf-transform/extensions')
const draco3d = req('draco3dgltf')
const sharp = req('sharp')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule(),
})
const dir = process.argv[2] ?? 'public/vivo'
const ANILLOS = [1, 1, 1, 1, 0.66, 0.33] // weight of the new normal on the skin itself, then ring by ring round it
// What blender/vivo_banda/detalle_piezas.py built keeps its own normals: the pieces (eyes, studs, ring), found by their paint blocks,
// and the spot where Héctor's old ring was, a circle seen from the front; by rider
const PIEZAS = JSON.parse(readFileSync(new URL('./lib/atlas-detalle.json', import.meta.url)))
const RIGS = { tripo_material_06f9ab9f: 'alejandro', tripo_material_0bb1d129: 'diego',
  tripo_material_9f49df00: 'hector', tripo_material_581aaecb: 'manager' }
/** 1 where the vertex keeps its own normal (softly 0 at the rim of the circle). */
function propia(prim) {
  const quien = RIGS[prim.getMaterial().getName().slice(0, 23)], bloques = Object.values(PIEZAS.bloques[quien] ?? {}), liso = PIEZAS.liso[quien]
  const uv = prim.getAttribute('TEXCOORD_0'), pos = prim.getAttribute('POSITION'), t = [], p = []
  return Float32Array.from({ length: uv.getCount() }, (_, i) => {
    uv.getElement(i, t)
    if (bloques.some(([x, y, l]) => t[0] >= x && t[0] <= x + l && t[1] >= y && t[1] <= y + l)) return 1
    if (!liso) return 0
    pos.getElement(i, p)
    const [x, y, r] = liso
    return p[2] < -0.9 ? Math.min(1, Math.max(0, (r + 0.008 - Math.hypot(p[0] - x, p[1] - y)) / 0.006)) : 0
  })
}

const mallas = process.argv[3]
/** `pos` with the vertices that were pushed back under the eyes where they were before (rows: new position, old position). */
function sinHundir(pos, material, suya) {
  const archivo = mallas && join(mallas, `reparto-${RIGS[material.slice(0, 23)]}_v5.hundidos.bin`)
  if (!archivo || !existsSync(archivo)) return pos
  const b = readFileSync(archivo), filas = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
  const celda = (x, y, z) => `${x},${y},${z}`, rejilla = new Map()
  for (let f = 0; f < filas.length; f += 6) {
    const k = celda(...[0, 1, 2].map((q) => Math.round(filas[f + q] * 1000)))
    if (!rejilla.has(k)) rejilla.set(k, [])
    rejilla.get(k).push(f)
  }
  const sal = pos.slice()
  let n = 0
  for (let i = 0; i < suya.length; i++) {
    if (suya[i] === 1) continue
    const c = [0, 1, 2].map((q) => Math.round(pos[i * 3 + q] * 1000))
    let mejor = -1, d = 3e-4 // the files quantise positions to about 0.1 mm
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      for (const f of rejilla.get(celda(c[0] + x, c[1] + y, c[2] + z)) ?? []) {
        const dist = Math.hypot(pos[i * 3] - filas[f], pos[i * 3 + 1] - filas[f + 1], pos[i * 3 + 2] - filas[f + 2])
        if (dist < d) { d = dist; mejor = f }
      }
    }
    if (mejor < 0) continue
    sal.set(filas.subarray(mejor + 3, mejor + 6), i * 3)
    n++
  }
  console.log(material.slice(0, 23), `${n} vertices shaded from before the push`)
  return sal
}

/** 1 where the colour atlas is skin under the vertex (the test of blender/vivo_banda/texturas.py). */
async function piel(prim) {
  const img = prim.getMaterial().getBaseColorTexture().getImage()
  const { data, info } = await sharp(img).raw().toBuffer({ resolveWithObject: true })
  const uv = prim.getAttribute('TEXCOORD_0'), n = uv.getCount(), sal = new Float32Array(n), t = []
  for (let i = 0; i < n; i++) {
    uv.getElement(i, t)
    const x = Math.min(info.width - 1, Math.max(0, Math.floor(t[0] * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.floor(t[1] * info.height)))
    const o = (y * info.width + x) * info.channels, r = data[o] / 255, g = data[o + 1] / 255, b = data[o + 2] / 255
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx > 0 ? (mx - mn) / mx : 0, tono = mx === r ? ((g - b) / Math.max(mx - mn, 1e-6)) * 60 : 999
    sal[i] = +(mx === r && mx > 0.3 && sat > 0.2 && sat < 0.8 && tono >= 4 && tono < 36)
  }
  return sal
}

/** How much of the new normal each vertex takes: the skin and the rings of vertices round it, across UV seams. */
function alcance(pos, idx, esPiel) {
  const mapa = new Map(), de = new Int32Array(esPiel.length)
  for (let i = 0; i < de.length; i++) {
    const k = Math.round(pos[i * 3] * 1e5) + ',' + Math.round(pos[i * 3 + 1] * 1e5) + ',' + Math.round(pos[i * 3 + 2] * 1e5)
    let v = mapa.get(k)
    if (v === undefined) mapa.set(k, (v = mapa.size))
    de[i] = v
  }
  const w = new Float32Array(mapa.size)
  for (let i = 0; i < de.length; i++) w[de[i]] = Math.max(w[de[i]], esPiel[i] * ANILLOS[0])
  for (const peso of ANILLOS.slice(1)) {
    const antes = w.slice()
    for (let f = 0; f < idx.length; f += 3) {
      const a = de[idx[f]], b = de[idx[f + 1]], c = de[idx[f + 2]]
      if (antes[a] || antes[b] || antes[c]) for (const v of [a, b, c]) if (!w[v]) w[v] = peso
    }
  }
  return Float32Array.from(de, (v) => w[v])
}

const nuevas = new Map() // material name -> normals, computed on the WebP file and used for both: the two hold the same geometry
for (const nombre of ['reparto-escritorio.glb', 'reparto-ktx2.glb']) {
  const archivo = join(dir, nombre), antes = statSync(archivo).size
  const doc = await io.read(archivo)
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const material = prim.getMaterial().getName()
      if (!material.startsWith('tripo_material_')) continue
      const posicion = prim.getAttribute('POSITION'), normal = prim.getAttribute('NORMAL'), n = posicion.getCount()
      const pos = new Float32Array(n * 3), t = []
      for (let i = 0; i < n; i++) pos.set(posicion.getElement(i, t), i * 3)
      const idx = Uint32Array.from(prim.getIndices().getArray())
      if (!nuevas.has(material)) {
        const suya = propia(prim), w = alcance(pos, idx, await piel(prim)).map((x, i) => x * (1 - suya[i])), filtrada = normalesFiltradas(sinHundir(pos, material, suya), idx), sal = new Float32Array(n * 3)
        for (let i = 0; i < n; i++) {
          normal.getElement(i, t)
          const v = [0, 1, 2].map((q) => t[q] + (filtrada[i * 3 + q] - t[q]) * w[i]), l = Math.hypot(...v) || 1
          for (let q = 0; q < 3; q++) sal[i * 3 + q] = v[q] / l
        }
        nuevas.set(material, { pos, sal })
        console.log(material.slice(0, 23), `${n} vertices, new normals on ${w.reduce((a, x) => a + +(x > 0), 0)}`)
      }
      const { pos: base, sal } = nuevas.get(material)
      if (base.length !== pos.length || base.some((x, i) => Math.abs(x - pos[i]) > 1e-6)) throw new Error(`${nombre}: ${material} is not the geometry of reparto-escritorio.glb`)
      normal.setArray(sal)
    }
  }
  doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({
    method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER, quantizationBits: { POSITION: 14, NORMAL: 10, TEX_COORD: 14, COLOR: 8, GENERIC: 12 },
  })
  await io.write(archivo, doc)
  console.log(nombre, antes, '->', statSync(archivo).size, 'bytes')
}
