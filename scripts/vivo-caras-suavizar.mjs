// Evens out the stored light on the riders' face and hand skin (review V1, 2026-12-23): the bake is one noisy, undenoised Cycles value per vertex,
// which a phone draws as burnt brown patches next to near-white cheeks. Only head, neck and hand vertices whose texture is skin change; hair, caps,
// glasses, eyes, bodies and the unseen rest keep their bytes' values. Skin no bake camera saw takes the light of the skin around it instead of
// the body's flat factor. The head and each hand are evened on their own: a hand never takes the face's light. Run after scripts/vivo-horno-empaquetar.py, once (it marks the file and refuses a second run).
//   GT=<gltf-transform deps dir> bun scripts/vivo-caras-suavizar.mjs [public/vivo]
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { decodificarHorno } from '../src/lib/vivoHorno.ts'

const req = createRequire(join(process.env.GT ?? '.', 'node_modules', 'x.js'))
const { NodeIO } = req('@gltf-transform/core')
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions')
const draco3d = req('draco3dgltf')
const sharp = req('sharp')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() })
const dir = process.argv[2] ?? 'public/vivo'
const RADIO = Number(process.env.CARAS_RADIO ?? 0.035) // model units, the neighbourhood whose light is averaged (gaussian, sigma RADIO / 2)
const PROMEDIO = Number(process.env.CARAS_PROMEDIO ?? 0.35) // how far each value then goes toward the mean of its own head or hand

const ruta = join(dir, 'cabina-horno-reparto-p.bin')
const bytes = new Uint8Array(gunzipSync(readFileSync(ruta)))
const lh = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true)
const cab = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + lh)))
if (cab.caras) throw new Error(`${ruta} already has its faces evened out: repack it first`)
const horno = decodificarHorno(bytes)
const [lb, cb] = cab.bits
const redondear = (x, q) => Math.min(255, Math.max(0, ((x + ((1 << q) >> 1)) >> q) << q))
const doc = await io.read(join(dir, 'reparto.glb'))

/** The part of a rider a bone belongs to, or null when its skin is left as baked. */
const parte = (hueso) => (/(Head|Neck)$/.test(hueso) ? 'cabeza' : /(Left|Right)Hand[A-Za-z]*\d?$/.exec(hueso)?.[1] ?? null)

/** Warm, fairly light and neither grey nor saturated: the flat skin tones of these atlases. */
function esPiel(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), s = max ? (max - min) / max : 0
  return r === max && max > 100 && s > 0.18 && s < 0.75 && g >= b && (g - b) / (max - min) < 0.8
}

const cuerpos = [], metas = []
for (const m of cab.mesh) {
  const rig = m.k.split('/')[1], h = horno.get(m.k)
  const nodo = doc.getRoot().listNodes().find((n) => n.getName() === rig)
  const prim = nodo.getMesh().listPrimitives()[0]
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), UV = prim.getAttribute('TEXCOORD_0'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0')
  const huesos = nodo.getSkin().listJoints().map((j) => j.getName())
  const atlas = await sharp(Buffer.from(prim.getMaterial().getBaseColorTexture().getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height, channels } = atlas.info
  const n = P.getCount()
  if (n !== m.v) throw new Error(`${rig}: reparto.glb has ${n} vertices, the bake ${m.v}`)
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), partes = { cabeza: [], Left: [], Right: [] }
  const a = [], w = [], v = []
  for (let i = 0; i < n; i++) {
    pos.set(P.getElement(i, v), i * 3); nor.set(N.getElement(i, v), i * 3)
    J.getElement(i, a); W.getElement(i, w)
    let k = 0
    for (let j = 1; j < 4; j++) if (w[j] > w[k]) k = j
    const de = parte(huesos[a[k]])
    if (!de) continue
    UV.getElement(i, v)
    const x = Math.min(width - 1, Math.floor((v[0] - Math.floor(v[0])) * width)), y = Math.min(height - 1, Math.floor((v[1] - Math.floor(v[1])) * height))
    const o = (y * width + x) * channels
    if (esPiel(atlas.data[o], atlas.data[o + 1], atlas.data[o + 2])) partes[de].push(i)
  }

  const rango = new Int32Array(n).fill(-1)
  h.idx.forEach((i, k) => { rango[i] = k })
  // averaged in gamma space: the bake's range is wide (a few values are 50 times the median) and a linear mean would follow those alone
  const luz = (i, c) => h.rgb[rango[i] * 3 + c] ** (1 / 2.2)
  const celda = (x, y, z) => `${Math.floor(x / RADIO)},${Math.floor(y / RADIO)},${Math.floor(z / RADIO)}`
  const nueva = new Map(), informe = []
  for (const [nombre, piel] of Object.entries(partes)) {
    const vistos = piel.filter((i) => rango[i] >= 0)
    if (!vistos.length) continue // a part no camera saw keeps the body's flat factor
    const media = [0, 1, 2].map((c) => vistos.reduce((s, i) => s + luz(i, c), 0) / vistos.length)
    const rejilla = new Map()
    for (const i of vistos) {
      const k = celda(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
      if (!rejilla.has(k)) rejilla.set(k, [])
      rejilla.get(k).push(i)
    }
    for (const i of piel) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], suma = [0, 0, 0]
      let peso = 0
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        for (const j of rejilla.get(celda(x + dx * RADIO, y + dy * RADIO, z + dz * RADIO)) ?? []) {
          const d2 = (pos[j * 3] - x) ** 2 + (pos[j * 3 + 1] - y) ** 2 + (pos[j * 3 + 2] - z) ** 2
          if (d2 > RADIO * RADIO || nor[i * 3] * nor[j * 3] + nor[i * 3 + 1] * nor[j * 3 + 1] + nor[i * 3 + 2] * nor[j * 3 + 2] < 0.2) continue
          const g = Math.exp(-d2 / (RADIO * RADIO / 2))
          peso += g
          for (let c = 0; c < 3; c++) suma[c] += g * luz(j, c)
        }
      }
      nueva.set(i, [0, 1, 2].map((c) => ((peso ? suma[c] / peso : media[c]) * (1 - PROMEDIO) + media[c] * PROMEDIO) ** 2.2))
    }
    informe.push(`${nombre} ${piel.length} (${piel.length - vistos.length} unseen)`)
  }
  if (!nueva.size) throw new Error(`${rig}: no baked skin vertex`)

  // packed as vivo-horno-empaquetar.py does, against the mesh's own gain (an average cannot exceed it)
  const idx = [...new Set([...h.idx, ...nueva.keys()])].sort((p, q) => p - q)
  const g8 = new Uint8Array(idx.length), dr = new Uint8Array(idx.length), db = new Uint8Array(idx.length)
  const gain = m.gain ?? cab.gain
  idx.forEach((i, k) => {
    const [r, g, b] = (nueva.get(i) ?? h.rgb.subarray(rango[i] * 3, rango[i] * 3 + 3)).map((x) => Math.round(Math.min(1, Math.max(0, x / gain)) ** (1 / 2.2) * 255))
    const gq = redondear(g, 8 - lb)
    g8[k] = gq; dr[k] = redondear(r - gq + 128, 8 - cb); db[k] = redondear(b - gq + 128, 8 - cb)
  })
  const varint = []
  let prev = 0
  for (const i of idx) { let d = i - prev; prev = i; while (d >= 0x80) { varint.push((d & 0x7f) | 0x80); d >>= 7 } varint.push(d) }
  metas.push({ ...m, n: idx.length })
  cuerpos.push(Uint8Array.from([...varint, ...g8, ...dr, ...db]))
  console.log(`${rig}: skin vertices ${informe.join(', ')}`)
}

const cabeza = new TextEncoder().encode(JSON.stringify({ ...cab, caras: { radio: RADIO, promedio: PROMEDIO }, mesh: metas }))
const salida = new Uint8Array(4 + cabeza.length + cuerpos.reduce((s, c) => s + c.length, 0))
new DataView(salida.buffer).setUint32(0, cabeza.length, true)
salida.set(cabeza, 4)
let o = 4 + cabeza.length
for (const c of cuerpos) { salida.set(c, o); o += c.length }
const gz = gzipSync(salida, { level: 9 })
writeFileSync(ruta, gz)
console.log('cabina-horno-reparto-p.bin', gz.length, 'bytes')
