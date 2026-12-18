#!/usr/bin/env node
// Copy one rig's baked clip from a freshly built reparto.glb into the shipped one, byte for byte, touching nothing else.
//   node scripts/g63/trasplantar_clip.mjs <shipped.glb> <fresh.glb> <clip name> <out.glb> [eps=1e-4]
// Why: the shipped reparto.glb carries Héctor's polished cap (e43ab85), built once with a toolchain and cap sources that a rebuild from this worktree
// does not have, so a full rebuild would undo it. A pose change lives only in the clip's output arrays (STEP keys of every bone: float32 accessors
// of the same size), so those are the only bytes that move. Each channel is matched by the node's name path from the scene root and its target path;
// the accessors must have the same type and count and their bytes must overlap no other accessor's. A channel whose values differ by less than `eps`
// (the float noise of decomposing a baked matrix again: the fingers, which a pose of the arm does not change) keeps the shipped bytes. Prints what changed; exit 1 when something does not fit.
import { readFileSync, writeFileSync } from 'node:fs'

const [destino, fuente, clip, salida, epsilon = '1e-4'] = process.argv.slice(2)
const EPS = Number(epsilon)
const leer = (f) => {
  const b = readFileSync(f), fin = 20 + b.readUInt32LE(12)
  return { b, json: JSON.parse(b.subarray(20, fin)), bin: fin + 8 }
}
const D = leer(destino), F = leer(fuente)
const rutas = (g) => { // node index -> names from the root
  const padre = new Map()
  g.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => padre.set(c, i)))
  const r = (i) => (padre.has(i) ? r(padre.get(i)) + '/' : '') + (g.nodes[i].name ?? i)
  return g.nodes.map((_, i) => r(i))
}
const canales = (G) => {
  const R = rutas(G.json), a = G.json.animations.find((x) => x.name === clip)
  if (!a) throw new Error(`no animation ${clip} in ${G === D ? destino : fuente}`)
  const m = new Map()
  for (const c of a.channels) {
    const k = `${R[c.target.node]}|${c.target.path}`
    if (m.has(k)) throw new Error(`channel ${k} twice`)
    m.set(k, { ent: G.json.accessors[a.samplers[c.sampler].input], sal: G.json.accessors[a.samplers[c.sampler].output] })
  }
  return m
}
const cd = canales(D), cf = canales(F)
const bytes = (G, a) => { const v = G.json.bufferViews[a.bufferView], o = G.bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), n = a.count * { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type] * 4; return [o, n] }
const solapa = (a) => { // does another accessor of the shipped file touch this accessor's bytes?
  const [o, n] = bytes(D, a)
  return D.json.accessors.some((x) => {
    if (x === a || x.bufferView === undefined) return false
    const v = D.json.bufferViews[x.bufferView], p = D.bin + (v.byteOffset ?? 0) + (x.byteOffset ?? 0)
    const t = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[x.type] * ({ 5126: 4, 5125: 4, 5123: 2, 5122: 2, 5121: 1, 5120: 1 }[x.componentType] ?? 4)
    return p < o + n && o < p + x.count * t
  })
}
const salida_ = Buffer.from(D.b)
let cambiados = 0, error = false, ruido = 0, nombres = new Set()
if (cd.size !== cf.size) { console.log(`channel counts differ: shipped ${cd.size}, fresh ${cf.size}`); error = true }
for (const [k, d] of cd) {
  const f = cf.get(k)
  if (!f) { console.log('missing in the fresh file:', k); error = true; continue }
  for (const par of ['ent', 'sal']) {
    const a = d[par], b = f[par]
    if (a.type !== b.type || a.count !== b.count || a.componentType !== 5126 || b.componentType !== 5126) { console.log('does not fit:', k, par); error = true; continue }
    const [oa, n] = bytes(D, a), [ob] = bytes(F, b)
    if (D.b.compare(F.b, ob, ob + n, oa, oa + n) === 0) continue
    if (par === 'ent') { console.log('the key times differ:', k); error = true; continue }
    const va = new Float32Array(D.b.buffer.slice(D.b.byteOffset + oa, D.b.byteOffset + oa + n)), vb = new Float32Array(F.b.buffer.slice(F.b.byteOffset + ob, F.b.byteOffset + ob + n))
    const dif = va.reduce((m, x, i) => Math.max(m, Math.abs(x - vb[i])), 0)
    if (dif < EPS) { ruido = Math.max(ruido, dif); continue }
    if (solapa(a)) { console.log('overlaps another accessor:', k); error = true; continue }
    F.b.copy(salida_, oa, ob, ob + n)
    cambiados++
    nombres.add(k.split('/').pop().split('|')[0].replace('mixamorig:', ''))
  }
}
console.log(`${clip}: ${cambiados} of ${cd.size} channels changed, on bones ${[...nombres].join(' ')}; channels under eps kept (largest difference ${ruido.toExponential(1)})`)
if (error) process.exit(1)
writeFileSync(salida, salida_)
