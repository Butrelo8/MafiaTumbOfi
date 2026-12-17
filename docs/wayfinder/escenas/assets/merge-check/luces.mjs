#!/usr/bin/env node
// Ticket 15: does the tail-light flash change pixels? Pin the tail-light material's emissiveIntensity at its base (3.6),
// at the flash value (10.8) and at the base again, screenshot each at the stop 4 B camera, and count the pixels that
// change inside the projected tail-light boxes. The base-vs-base pair is the noise floor (the truck sways).
//   node luces.mjs <url>       (1440 only)
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await nav.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
const espera = (js) => p.waitForFunction(js, null, { timeout: 600000, polling: 200 })
const ir = (id) => p.evaluate((i) => document.getElementById(i).scrollIntoView(), id)
await p.goto(process.argv[2], { waitUntil: 'commit' })
await espera(() => window.__vivo?.fases.exterior)
await ir('caja'); await espera(() => Math.abs(window.__vivo.estado().progreso - 1) < 0.02)
await espera(() => window.__vivo.fases.coches)
await ir('placa'); await espera(() => Math.abs(window.__vivo.estado().progreso - 3) < 0.02)
const cajas = await p.evaluate(() => {
  const v = window.__vivo, out = []; let m = null
  v.escena.traverse((o) => { if (o.material?.name === 'web_luz_calavera') { m = o.material; out.push(o) } })
  let pin = m.emissiveIntensity
  Object.defineProperty(m, 'emissiveIntensity', { get: () => pin, set() {}, configurable: true })
  window.__pin = (x) => { pin = x }
  return out.map((o) => {
    o.updateWorldMatrix(true, false); const g = o.geometry; g.computeBoundingBox(); const b = g.boundingBox
    const xs = [], ys = []
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
      const q = o.localToWorld(new b.min.constructor(x, y, z)).project(v.cam); xs.push((q.x + 1) / 2 * innerWidth); ys.push((1 - q.y) / 2 * innerHeight)
    }
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round)
  })
})
const sacar = async (n, x) => { await p.evaluate((v) => window.__pin(v), x); await p.waitForTimeout(1500); await p.screenshot({ timeout: 240000, path: `${aqui}/1440-11-luces-${n}.png`, type: 'png' }) }
await sacar('base-a', 3.6); await sacar('flash', 10.8); await sacar('base-b', 3.6)
writeFileSync(`${aqui}/luces-cajas.json`, JSON.stringify(cajas))
console.log(JSON.stringify(cajas))
await nav.close()
