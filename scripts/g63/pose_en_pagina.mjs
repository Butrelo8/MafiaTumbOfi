#!/usr/bin/env node
// (GLTFLoader names the rigs' same-named bones Hips, Hips_1, ...: the suffix is stripped to match.)
// Also asserts Diego's elbows (>= 2 cm) and wrists (>= 8 cm) ahead of the torso plane at every frame of 2 s of his playing ping-pong clip (exit 1 otherwise).
// The cast as the live page poses it against the owner's dump: every bone of each v5 rig in world space (three.js), converted to
// Blender axes, against his world matrix x bone matrix (+DZ). Truck sway is off (?f=0).
//   PW=E:\tmp\pw-vivo\node_modules\playwright-core CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe" WSLENV=PW:CHROME \
//     node.exe scripts/g63/pose_en_pagina.mjs <url> <dueno.json (Windows)> [DZ=-0.28]
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW)
const [url, duenoPath, dz = '-0.28'] = process.argv.slice(2)
const dueno = JSON.parse(readFileSync(duenoPath, 'utf8'))
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--ignore-gpu-blocklist'] })
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
await page.goto(`${url}?f=0&parada=0&sinpantalla`, { waitUntil: 'load' })
await page.waitForFunction(() => window.__vivo?.cargado, null, { timeout: 120000 })
await page.waitForTimeout(1500)
const mundo = await page.evaluate(() => {
  const esc = window.__vivo.escena, out = {}
  esc.updateMatrixWorld(true)
  for (const q of ['manager', 'hector', 'alejandro', 'diego']) {
    const rig = esc.getObjectByName(`${q}_v5_rig`)
    out[q] = {}
    rig?.traverse((o) => { if (o.isBone) { const p = o.getWorldPosition(new o.position.constructor()); out[q][o.name.replace(/_\d+$/, '')] = [p.x, p.y, p.z] } })
  }
  return out
})
// Diego's arms ahead of the torso (see pose_en_glb.mjs): his clip plays ping-pong in the page, so a couple of seconds of frames cover both directions
// and every turnaround. The torso plane runs through Hips and Spine2, its normal points toward the knees.
const muestras = await page.evaluate(() => new Promise((listo) => {
  const esc = window.__vivo.escena, rig = esc.getObjectByName('diego_v5_rig'), peor = {}
  let n = 0
  const t0 = performance.now()
  const paso = () => {
    esc.updateMatrixWorld(true)
    const b = {}
    rig.traverse((o) => { if (o.isBone) b[o.name.replace(/_\d+$/, '')] = o.getWorldPosition(new o.position.constructor()) })
    const P = (k) => b['mixamorig' + k]
    const eje = P('Spine2').clone().sub(P('Hips')), lat = P('RightUpLeg').clone().sub(P('LeftUpLeg'))
    const nor = lat.clone().cross(eje).normalize()
    if (nor.dot(P('LeftLeg').clone().sub(P('Hips'))) < 0) nor.negate()
    for (const [lado, H] of [['izq', 'Left'], ['der', 'Right']]) for (const [que, hueso] of [['codo', 'ForeArm'], ['muneca', 'Hand']]) {
      const k = `${lado} ${que}`
      peor[k] = Math.min(peor[k] ?? Infinity, P(H + hueso).clone().sub(P('Hips')).dot(nor))
    }
    n++
    if (performance.now() - t0 < 2000) requestAnimationFrame(paso)
    else listo({ peor, n })
  }
  requestAnimationFrame(paso)
}))
let falla = false
for (const [k, v] of Object.entries(muestras.peor)) {
  const minimo = k.endsWith('codo') ? 0.02 : 0.08
  console.log('diego', k, 'ahead of the torso at the worst of', muestras.n, 'frames:', (v * 100).toFixed(1), 'cm', v >= minimo ? 'ok' : `FAIL (needs ${minimo * 100} cm)`)
  if (v < minimo) falla = true
}
const mul = (M, p) => [0, 1, 2].map((r) => M[r][0] * p[0] + M[r][1] * p[1] + M[r][2] * p[2] + M[r][3])
for (const q of Object.keys(dueno.rigs)) {
  const d = []
  for (const [nom, B] of Object.entries(dueno.rigs[q].huesos)) {
    const p = mundo[q][nom.replace(':', '')]
    if (!p) continue
    const bl = [p[0], -p[2], p[1]] // three (x, y up, z) -> Blender (x, -z, y)
    const po = mul(dueno.rigs[q].mundo, [B[0][3], B[1][3], B[2][3]])
    d.push([Math.hypot(bl[0] - po[0], bl[1] - po[1], bl[2] - po[2] - Number(dz)), nom])
  }
  d.sort((a, b) => b[0] - a[0])
  console.log(q, 'bones matched', d.length, '/', Object.keys(dueno.rigs[q].huesos).length, 'max', d[0]?.[0].toFixed(4), d[0]?.[1], 'median', d[d.length >> 1]?.[0].toFixed(4))
}
await browser.close()
if (falla) process.exitCode = 1
