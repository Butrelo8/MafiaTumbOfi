#!/usr/bin/env node
// Cast pose inside a GLB, no Blender and no browser: forward kinematics of every joint of the four v5 rigs at the clip's time T (default 0),
// in Blender axes, against the owner's dump (blender/props/reparto_pose_dueno.json). Expect 0.0000 for all four. DZ lowers his side
// (the G63 cast shift is -0.28; the d7f18f1c / old crudo files use 0).
// Diego's arms (ticket 31 follow-up): his elbows and wrists must sit ahead of the torso, at every key of his clip and in both playback
// directions (the page plays his clip ping-pong), see `adelante` at the end: exit code 1 when an elbow is under 2 cm or a wrist under 8 cm ahead.
//   GT=<dir whose node_modules has @gltf-transform/{core,extensions}, draco3dgltf> node scripts/g63/pose_en_glb.mjs <reparto.glb | escena.glb> <dueno.json> [T=0] [DZ=0]
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
const req = createRequire(join(process.env.GT, 'node_modules', 'x.js'))
const { NodeIO } = req('@gltf-transform/core')
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions')
const draco3d = req('draco3dgltf')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() })
const [glb, duenoPath, tiempo = '0', dz = '0'] = process.argv.slice(2)
let t = Number(tiempo)
const dueno = JSON.parse(readFileSync(duenoPath, 'utf8'))
const doc = await io.read(glb)
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o }
function compose(T, Q, S) {
  const [x, y, z, w] = Q
  const m = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1]
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 4 + r] *= S[c]
  m[12] = T[0]; m[13] = T[1]; m[14] = T[2]
  return m
}
const anim = new Map() // node -> {translation, rotation, scale} sampled at t, per animation name
function muestrear(a, canal) {
  const s = canal.getSampler(), ti = s.getInput().getArray(), v = s.getOutput().getArray(), n = canal.getTargetPath() === 'rotation' ? 4 : 3
  let i = 0
  while (i + 1 < ti.length && ti[i + 1] <= t) i++
  return Array.from(v.slice(i * n, i * n + n))
}
const clipsEn = () => {
  const out = {}
  for (const a of doc.getRoot().listAnimations()) {
    const m = new Map()
    for (const c of a.listChannels()) { const nd = c.getTargetNode(); if (!m.has(nd)) m.set(nd, {}); m.get(nd)[c.getTargetPath()] = muestrear(a, c) }
    out[a.getName()] = m
  }
  return out
}
let animDe = clipsEn()
const mundoDe = (n, m) => {
  const a = m.get(n) ?? {}
  const loc = compose(a.translation ?? n.getTranslation(), a.rotation ?? n.getRotation(), a.scale ?? n.getScale())
  const p = n.getParentNode()
  return p ? mul(mundoDe(p, m), loc) : loc
}
const aBlender = (p) => [p[0], -p[2], p[1]] // glTF y-up -> Blender z-up
const mulM = (M, p) => [0, 1, 2].map((r) => M[r][0] * p[0] + M[r][1] * p[1] + M[r][2] * p[2] + M[r][3])
for (const q of ['manager', 'hector', 'alejandro', 'diego']) {
  const rig = doc.getRoot().listNodes().find((n) => n.getName() === `${q}_v5_rig`)
  const clip = animDe[q] ?? new Map()
  const d = []
  rig.traverse((n) => {
    const nom = n.getName()
    if (!dueno.rigs[q].huesos[nom]) return
    const W = mundoDe(n, clip)
    const pg = aBlender([W[12], W[13], W[14]])
    const B = dueno.rigs[q].huesos[nom]
    const po = mulM(dueno.rigs[q].mundo, [B[0][3], B[1][3], B[2][3]])
    d.push([Math.hypot(...pg.map((v, i) => v - po[i] - (i === 2 ? Number(dz) : 0))), nom])
  })
  d.sort((a, b) => b[0] - a[0])
  const head = d.find((x) => /HeadTop/.test(x[1]))
  console.log(q, 'joints', d.length, 'max', d[0][0].toFixed(4), d[0][1], 'median', d[d.length >> 1][0].toFixed(4), 'HeadTop', head?.[0].toFixed(4), 'clipNodes', clip.size)
}

// Diego's arms ahead of the torso: the plane through Hips and Spine2 (the spine line, so the plane's normal is perpendicular to it and to the line
// between the hips), normal pointing toward the knees. His clip has STEP keys, so a sample at a key time holds that key until the next one; the page
// plays it ping-pong, which runs the keys forward and then backward and so turns around at both ends. Sampling every key time and a hair either side
// of it (so the value held before and after each key, the turnarounds included) covers both directions.
const MIN_CODO = 0.02, MIN_MUNECA = 0.08
const diego = doc.getRoot().listNodes().find((n) => n.getName() === 'diego_v5_rig')
const porNombre = {}
diego.traverse((n) => { porNombre[n.getName()] = n })
const claves = new Set([0])
for (const c of doc.getRoot().listAnimations().find((a) => a.getName() === 'diego').listChannels()) for (const k of c.getSampler().getInput().getArray()) claves.add(k)
const tiempos = [...claves].flatMap((k) => [k - 1e-4, k, k + 1e-4]).filter((k) => k >= 0)
const peor = {}
for (const tt of tiempos) {
  t = tt
  animDe = clipsEn()
  const clip = animDe.diego
  const P = (nom) => { const W = mundoDe(porNombre['mixamorig:' + nom], clip); return aBlender([W[12], W[13], W[14]]) }
  const sub = (a, b) => a.map((v, i) => v - b[i])
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const cad = P('Hips')
  let nor = cruz(sub(P('RightUpLeg'), P('LeftUpLeg')), sub(P('Spine2'), cad))
  const largo = Math.hypot(...nor)
  nor = nor.map((v) => v / largo)
  const rodilla = sub(P('LeftLeg'), cad)
  if (nor[0] * rodilla[0] + nor[1] * rodilla[1] + nor[2] * rodilla[2] < 0) nor = nor.map((v) => -v)
  for (const [lado, H] of [['izq', 'Left'], ['der', 'Right']]) for (const [que, hueso] of [['codo', 'ForeArm'], ['muneca', 'Hand']]) {
    const d = sub(P(H + hueso), cad)
    const v = d[0] * nor[0] + d[1] * nor[1] + d[2] * nor[2]
    const k = `${lado} ${que}`
    peor[k] = Math.min(peor[k] ?? Infinity, v)
  }
}
let falla = false
for (const [k, v] of Object.entries(peor)) {
  const minimo = k.endsWith('codo') ? MIN_CODO : MIN_MUNECA
  console.log('diego', k, 'ahead of the torso at the worst of', tiempos.length, 'samples:', (v * 100).toFixed(1), 'cm', v >= minimo ? 'ok' : `FAIL (needs ${minimo * 100} cm)`)
  if (v < minimo) falla = true
}
if (falla) process.exitCode = 1
