import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

// Diego sits with his hands on his thighs: at every key of his clip his elbows are at least 2 cm and his wrists at least 8 cm ahead of the torso
// plane (through Hips and Spine2, normal toward the knees). The solver once left them 13 cm and 5-6 cm behind it. His clip has STEP keys and the
// page plays it ping-pong, so every key, forward or backward, is one of the poses checked here. Same measure as scripts/g63/pose_en_glb.mjs, which
// reads the same file through gltf-transform; this one reads the raw GLB so it runs in the suite.
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o }
const compose = ([tx, ty, tz], [x, y, z, w], [sx, sy, sz]) => [
  (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
  2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
  2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1]
const sub = (a, b) => a.map((v, i) => v - b[i])
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

function adelante(archivo) {
  const glb = readFileSync(new URL(`../public/vivo/${archivo}`, import.meta.url))
  const fin = 20 + glb.readUInt32LE(12)
  const g = JSON.parse(glb.toString('utf8', 20, fin)), bin = fin + 8
  const salida = (i) => { // float32 values of accessor i
    const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = a.count * { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type]
    const o = bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0)
    return Array.from({ length: n }, (_, k) => glb.readFloatLE(o + 4 * k))
  }
  const padre = new Map()
  g.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => padre.set(c, i)))
  const clip = g.animations.find((a) => a.name === 'diego')
  const rig = g.nodes.findIndex((n) => n.name === 'diego_v5_rig')
  const huesos = new Map() // bone name -> node index, inside Diego's rig only
  const baja = (i) => { huesos.set(g.nodes[i].name, i); (g.nodes[i].children ?? []).forEach(baja) }
  baja(rig)
  const canales = clip.channels.map((c) => ({ nodo: c.target.node, campo: c.target.path, v: salida(clip.samplers[c.sampler].output), n: c.target.path === 'rotation' ? 4 : 3 }))
  const claves = clip.samplers[0].input !== undefined ? g.accessors[clip.samplers[0].input].count : 0
  const resultado = []
  for (let k = 0; k < claves; k++) {
    const trs = new Map()
    for (const c of canales) { const t = trs.get(c.nodo) ?? {}; t[c.campo] = c.v.slice(k * c.n, k * c.n + c.n); trs.set(c.nodo, t) }
    const mundo = (i) => {
      const t = trs.get(i) ?? {}, n = g.nodes[i]
      const loc = compose(t.translation ?? n.translation ?? [0, 0, 0], t.rotation ?? n.rotation ?? [0, 0, 0, 1], t.scale ?? n.scale ?? [1, 1, 1])
      return padre.has(i) ? mul(mundo(padre.get(i)), loc) : loc
    }
    const P = (nom) => { const W = mundo(huesos.get('mixamorig:' + nom)); return [W[12], W[13], W[14]] }
    const cad = P('Hips')
    let nor = cruz(sub(P('RightUpLeg'), P('LeftUpLeg')), sub(P('Spine2'), cad))
    if (dot(nor, sub(P('LeftLeg'), cad)) < 0) nor = nor.map((v) => -v)
    const l = Math.hypot(...nor)
    const d = (hueso) => dot(sub(P(hueso), cad), nor) / l
    resultado.push({ codoIzq: d('LeftForeArm'), codoDer: d('RightForeArm'), munecaIzq: d('LeftHand'), munecaDer: d('RightHand') })
  }
  return resultado
}

for (const archivo of ['reparto.glb', 'reparto-ktx2.glb', 'reparto-escritorio.glb']) {
  test(`los brazos de Diego quedan delante del torso en ${archivo}`, () => {
    const claves = adelante(archivo)
    expect(claves.length).toBeGreaterThan(1)
    for (const c of claves) {
      expect(Math.min(c.codoIzq, c.codoDer)).toBeGreaterThanOrEqual(0.02)
      expect(Math.min(c.munecaIzq, c.munecaDer)).toBeGreaterThanOrEqual(0.08)
    }
  })
}
