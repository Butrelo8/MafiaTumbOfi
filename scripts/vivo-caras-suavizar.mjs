// The phone's light on the riders' heads, forearms and hands. The bake is one noisy, undenoised Cycles value per vertex, which a phone draws as
// burnt brown patches next to near-white cheeks; averaging neighbours (review V1, 2026-12-23) evened the noise but flattened the form. Here
// each head and each forearm-with-hand gets a smooth function of the surface direction (9-term spherical harmonics) fitted to its baked
// vertices with the outliers weighted down: round shading, no noise, the same direction and colour of light, and the vertices no bake camera
// saw take it too. The direction is the mesh's normal averaged over its neighbours, so a crease (eye rim, nostril, hairline) takes no dot of
// its own. A vertex shared with the body blends by its bone weights. Each part's level and contrast are then set against the desktop light (AJUSTE).
//   raw reparto bake first: it refuses a payload that already went through it (restore it from git, or repack: vivo-horno-empaquetar.py)
//   GT=<gltf-transform deps dir> bun scripts/vivo-caras-suavizar.mjs [public/vivo]
// Rewrites cabina-horno-reparto-p.bin and the `brazos/*` entries of cabina-horno-p.bin; then run scripts/vivo-cuerpo-horno.mjs.
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { decodificarHorno } from '../src/lib/vivoHorno.ts'

const req = createRequire(join(process.env.GT ?? '.', 'node_modules', 'x.js'))
const { NodeIO } = req('@gltf-transform/core')
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions')
const draco3d = req('draco3dgltf')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() })
const dir = process.argv[2] ?? 'public/vivo'
const RIGS = ['alejandro_v5', 'diego_v5', 'hector_v5', 'manager_v5']
// [level, contrast] per rig and part: the light times `level` (linear), its change with direction times `contrast`. Set from the same skin
// patches on phone and desktop at stop 2.
const AJUSTE = {
  alejandro_v5: { cabeza: [1, 0.6], izq: [1, 0.6], der: [1, 0.6] },
  diego_v5: { cabeza: [0.33, 0.6], izq: [0.6, 0.6], der: [0.6, 0.6] },
  hector_v5: { cabeza: [1, 0.6], izq: [1, 0.6], der: [1, 0.6] },
  manager_v5: { cabeza: [1.3, 0.45], izq: [1.2, 0.6], der: [1.2, 0.6] },
}
const SUAVE = 40 // rounds of normal averaging: at 6 probar-r3 reads the skin as blotchy, at 20 it only just passes
const RIDGE = 0.02 // holds the higher bands down where no baked vertex faces

const PARTES = { cabeza: /(Head|Neck|HeadTop_End)(_\d+)?$/, izq: /Left(ForeArm(Tw\d)?|Hand[A-Za-z]*\d?)(_\d+)?$/, der: /Right(ForeArm(Tw\d)?|Hand[A-Za-z]*\d?)(_\d+)?$/ }

const sh = (x, y, z) => [1, x, y, z, x * y, y * z, x * z, x * x - y * y, 3 * z * z - 1]

/** Solves the 9x9 normal equations in place (Gauss with partial pivoting). */
function resolver(A, b) {
  const n = b.length
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]]
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c]
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]
      b[r] -= f * b[c]
    }
  }
  const x = new Array(n).fill(0)
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]
    for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]
    x[r] = s / A[r][r]
  }
  return x
}

/** Huber-weighted ridge fit of one channel. */
function ajustar(B, y) {
  const n = y.length, peso = new Float64Array(n).fill(1)
  let coef
  for (let it = 0; it < 6; it++) {
    const A = Array.from({ length: 9 }, () => new Array(9).fill(0)), b = new Array(9).fill(0)
    for (let i = 0; i < n; i++) for (let r = 0; r < 9; r++) {
      b[r] += peso[i] * B[i][r] * y[i]
      for (let c = 0; c < 9; c++) A[r][c] += peso[i] * B[i][r] * B[i][c]
    }
    for (let r = 1; r < 9; r++) A[r][r] += RIDGE * n * (r < 4 ? 0.1 : 1)
    coef = resolver(A, b)
    const res = y.map((v, i) => Math.abs(v - B[i].reduce((s, q, k) => s + q * coef[k], 0)))
    const corte = 1.345 * ([...res].sort((p, q) => p - q)[n >> 1] / 0.6745 || 1e-3)
    for (let i = 0; i < n; i++) peso[i] = res[i] <= corte ? 1 : corte / res[i]
  }
  return coef
}

function leer(ruta) {
  const bytes = new Uint8Array(gunzipSync(readFileSync(ruta)))
  const lh = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true)
  const cab = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + lh)))
  if (cab.caras) throw new Error(`${ruta} already has its faces fitted: restore the raw bake first`)
  const trozos = []
  let p = 4 + lh
  for (const m of cab.mesh) {
    const ini = p
    for (let i = 0; i < m.n; i++) while (bytes[p++] & 0x80);
    p += 3 * m.n
    trozos.push({ m, datos: bytes.subarray(ini, p) })
  }
  return { cab, trozos, horno: decodificarHorno(bytes) }
}

/** The mesh's normals averaged over their neighbours, vertices split at UV seams welded by position. */
function suavizadas(prim) {
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), I = prim.getIndices().getArray()
  const claves = new Map(), de = new Int32Array(P.getCount()), v = []
  for (let i = 0; i < de.length; i++) {
    const k = P.getElement(i, v).map((x) => Math.round(x * 1e5)).join()
    if (!claves.has(k)) claves.set(k, claves.size)
    de[i] = claves.get(k)
  }
  let nor = new Float64Array(claves.size * 3)
  for (let i = 0; i < de.length; i++) N.getElement(i, v).forEach((x, c) => { nor[de[i] * 3 + c] += x })
  for (let it = 0; it < SUAVE; it++) {
    const suma = nor.slice()
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
      const p = de[I[t + k]], q = de[I[t + (k + 1) % 3]]
      for (let c = 0; c < 3; c++) { suma[p * 3 + c] += nor[q * 3 + c]; suma[q * 3 + c] += nor[p * 3 + c] }
    }
    for (let u = 0; u < claves.size; u++) {
      const l = Math.hypot(suma[u * 3], suma[u * 3 + 1], suma[u * 3 + 2]) || 1
      for (let c = 0; c < 3; c++) suma[u * 3 + c] /= l
    }
    nor = suma
  }
  return (i) => [0, 1, 2].map((c) => nor[de[i] * 3 + c])
}

/** Positions of a mesh's vertices as skin data: normal and the share of each part. */
async function vertices(archivo, nombre) {
  const doc = await io.read(join(dir, archivo))
  const nodo = doc.getRoot().listNodes().find((n) => n.getName() === nombre && n.getMesh())
  if (!nodo) return null
  const prim = nodo.getMesh().listPrimitives()[0]
  const N = prim.getAttribute('NORMAL'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0')
  const huesos = nodo.getSkin().listJoints().map((j) => j.getName())
  const de = Object.fromEntries(Object.entries(PARTES).map(([k, re]) => [k, huesos.map((h) => re.test(h))]))
  const n = N.getCount(), a = [], w = [], v = []
  const normales = suavizadas(prim)
  const base = [], parte = Object.fromEntries(Object.keys(PARTES).map((k) => [k, new Float32Array(n)]))
  for (let i = 0; i < n; i++) {
    base.push(sh(...normales(i)))
    J.getElement(i, a); W.getElement(i, w)
    for (const k in PARTES) for (let j = 0; j < 4; j++) if (de[k][a[j]]) parte[k][i] += w[j]
  }
  return { n, base, parte }
}

/** The mesh's baked values with the fitted parts blended in, packed as vivo-horno-empaquetar.py does. */
function empacar(cab, m, h, v, ajustes) {
  const [lb, cb] = cab.bits
  const redondear = (x, q) => Math.min(255, Math.max(0, ((x + ((1 << q) >> 1)) >> q) << q))
  const rango = new Int32Array(v.n).fill(-1)
  h.idx.forEach((i, k) => { rango[i] = k })
  const idx = [], rgb = []
  for (let i = 0; i < v.n; i++) {
    let w = 0
    const luz = [0, 0, 0]
    for (const k in ajustes) {
      const p = v.parte[k][i]
      if (p <= 0) continue
      w += p
      ajustes[k].coef.forEach((coef, c) => {
        const x = v.base[i].reduce((s, q, j) => s + q * coef[j], 0)
        luz[c] += p * Math.min(ajustes[k].alto[c], Math.max(ajustes[k].bajo[c], x))
      })
    }
    const crudo = rango[i] >= 0 ? [0, 1, 2].map((c) => h.rgb[rango[i] * 3 + c]) : null
    if (w < 0.01) { if (crudo) { idx.push(i); rgb.push(crudo) } continue }
    w = Math.min(1, w)
    const antes = crudo ?? h.resto
    idx.push(i)
    rgb.push([0, 1, 2].map((c) => ((luz[c] / Math.max(1e-6, Object.keys(ajustes).reduce((s, k) => s + v.parte[k][i], 0))) * w + antes[c] ** (1 / 2.2) * (1 - w)) ** 2.2))
  }
  // its own range: the level set in AJUSTE can leave the raw bake's gain half empty
  const gain = rgb.reduce((a, c) => Math.max(a, c[0], c[1], c[2]), 0) || (m.gain ?? cab.gain)
  const g8 = new Uint8Array(idx.length), dr = new Uint8Array(idx.length), db = new Uint8Array(idx.length)
  rgb.forEach((c, k) => {
    const [r, g, b] = c.map((x) => Math.round(Math.min(1, Math.max(0, x / gain)) ** (1 / 2.2) * 255))
    const gq = redondear(g, 8 - lb)
    g8[k] = gq; dr[k] = redondear(r - gq + 128, 8 - cb); db[k] = redondear(b - gq + 128, 8 - cb)
  })
  const varint = []
  let prev = 0
  for (const i of idx) { let d = i - prev; prev = i; while (d >= 0x80) { varint.push((d & 0x7f) | 0x80); d >>= 7 } varint.push(d) }
  return { m: { ...m, n: idx.length, gain }, datos: Uint8Array.from([...varint, ...g8, ...dr, ...db]) }
}

function escribir(nombre, cab, trozos) {
  const cabeza = new TextEncoder().encode(JSON.stringify({ ...cab, caras: { sh: 9, ridge: RIDGE }, mesh: trozos.map((t) => t.m) }))
  const salida = new Uint8Array(4 + cabeza.length + trozos.reduce((s, t) => s + t.datos.length, 0))
  new DataView(salida.buffer).setUint32(0, cabeza.length, true)
  salida.set(cabeza, 4)
  let o = 4 + cabeza.length
  for (const t of trozos) { salida.set(t.datos, o); o += t.datos.length }
  const gz = gzipSync(salida, { level: 9 })
  writeFileSync(join(dir, nombre), gz)
  console.log(nombre, gz.length, 'bytes')
}

const reparto = leer(join(dir, 'cabina-horno-reparto-p.bin')), inicial = leer(join(dir, 'cabina-horno-p.bin'))
const ajustes = {}
for (const rig of RIGS) {
  const v = await vertices('reparto.glb', rig), h = reparto.horno.get(`reparto/${rig}`)
  if (v.n !== h.v) throw new Error(`${rig}: reparto.glb has ${v.n} vertices, the bake ${h.v}`)
  ajustes[rig] = {}
  const informe = []
  for (const parte in PARTES) {
    const vistos = [...h.idx.keys()].filter((k) => v.parte[parte][h.idx[k]] >= 0.5)
    if (vistos.length < 50) { informe.push(`${parte} left as baked (${vistos.length} seen)`); continue }
    const B = vistos.map((k) => v.base[h.idx[k]])
    // fitted in gamma space: the bake's range is wide (a few values are 50 times the median)
    const y = [0, 1, 2].map((c) => vistos.map((k) => h.rgb[k * 3 + c] ** (1 / 2.2)))
    const orden = y.map((col) => [...col].sort((p, q) => p - q))
    const [nivel, contraste] = AJUSTE[rig][parte], g = nivel ** (1 / 2.2)
    ajustes[rig][parte] = {
      coef: y.map((col) => ajustar(B, col).map((c, j) => c * g * (j ? contraste : 1))),
      bajo: orden.map((o) => o[Math.floor(o.length * 0.08)] * g), alto: orden.map((o) => o[Math.floor(o.length * 0.92)] * g),
    }
    informe.push(`${parte} ${vistos.length} seen`)
  }
  console.log(rig, informe.join(', '))
}

escribir('cabina-horno-reparto-p.bin', reparto.cab, await Promise.all(reparto.trozos.map(async (t) => {
  const rig = t.m.k.split('/')[1]
  return empacar(reparto.cab, t.m, reparto.horno.get(t.m.k), await vertices('reparto.glb', rig), ajustes[rig])
})))
// the opening's full-detail arms take the same light as the cast that replaces them
escribir('cabina-horno-p.bin', inicial.cab, await Promise.all(inicial.trozos.map(async (t) => {
  const [tag, rig] = t.m.k.split('/')
  if (tag !== 'brazos') return t
  const v = await vertices('parada-brazos.glb', rig), h = inicial.horno.get(t.m.k)
  if (!v || v.n !== h.v) throw new Error(`${t.m.k}: parada-brazos.glb does not match the bake`)
  return empacar(inicial.cab, t.m, h, v, ajustes[rig])
})))
