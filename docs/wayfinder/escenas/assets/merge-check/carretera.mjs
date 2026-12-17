#!/usr/bin/env node
// Roadside view for ticket 26: the stop 3 windshield camera with the truck hidden, so posts, fence bays and the tire shop are
// not covered by the cab. Frames of natural driving (posts pass), then the shop forced into view.
//   node carretera.mjs <url> <390|1440>
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const [url, ancho = '1440'] = process.argv.slice(2)
const ctx = ancho === '390' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await nav.newContext(ctx)).newPage()
const espera = (js) => p.waitForFunction(js, null, { timeout: 600000, polling: 200 })
const foto = (n) => p.screenshot({ timeout: 240000, path: `${aqui}/${ancho}-${n}.jpg`, type: 'jpeg', quality: 92 })
await p.goto(url, { waitUntil: 'commit' })
await espera(() => window.__vivo?.fases.reparto)
await espera(() => window.__vivo.fases.exterior)
await p.evaluate(() => document.getElementById('caja').scrollIntoView()); await espera(() => Math.abs(window.__vivo.estado().progreso - 1) < 0.02)
await espera(() => window.__vivo.fases.coches)
await p.evaluate(() => document.getElementById('gira').scrollIntoView()); await espera(() => Math.abs(window.__vivo.estado().progreso - 2) < 0.02)
await p.evaluate(() => {
  const esc = window.__vivo.escena
  window.__verge = esc.children.find((c) => c.type === 'Group' && c.children.some((k) => k.isInstancedMesh && k.material.type === 'MeshBasicMaterial'))
  esc.getObjectByName('camion').visible = false
})
const z = []
for (let i = 0; i < 6; i++) { z.push(await p.evaluate(() => window.__verge.position.z)); await foto(`8-carretera-marcha-${i}`); await p.waitForTimeout(120) }
console.log('verge z at each frame', z)
// shop forced into view: world z = pos.z - 100 - k*768
for (const [n, zz] of [['lejos', 30], ['cerca', 80]]) {
  await p.evaluate((v) => Object.defineProperty(window.__verge.position, 'z', { get: () => v, set() {}, configurable: true }), zz)
  await p.waitForTimeout(600); await foto(`9-llantera-${n}`)
}
// seam: only the verge drawn, phase p vs p + 768 (its period) must be the same picture; p vs p + 192 (the old road period) must not
const solo = async (n, zz) => {
  await p.evaluate((v) => {
    Object.defineProperty(window.__verge.position, 'z', { get: () => v, set() {}, configurable: true })
    const e = window.__vivo.escena
    window.__ocultos = e.children.filter((c) => c !== window.__verge && c.visible); window.__ocultos.forEach((c) => (c.visible = false))
  }, zz)
  await p.waitForTimeout(800)
  await p.screenshot({ timeout: 240000, path: `${aqui}/${ancho}-10-verge-${n}.png`, type: 'png' })
  await p.evaluate(() => window.__ocultos.forEach((c) => (c.visible = true)))
}
await solo('fase100', 100); await solo('fase868', 868); await solo('fase292', 292)
await nav.close()
