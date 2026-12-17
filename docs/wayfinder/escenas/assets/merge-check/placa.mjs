#!/usr/bin/env node
// Ticket 15 on the live page: the rear plate from the stop 4 B camera. Screenshot, hover flash (every assignment to the
// tail-light material's emissiveIntensity is logged with its time, so a slow software-GL frame cannot hide a pulse),
// tap with sound off (no AudioContext) and with sound on (one), the /wa popup and the /e wa_click.
//   node placa.mjs <url> <390|1440>
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const [url, ancho = '1440'] = process.argv.slice(2)
const movil = ancho === '390'
const ctx = movil ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const contexto = await nav.newContext(ctx)
await contexto.route('**/wa/**', (r) => r.fulfill({ status: 200, contentType: 'text/plain', body: 'wa stub' }))
await contexto.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/plain', body: 'wa.me stub' }))
const popups = [], posts = []
contexto.on('page', (pg) => popups.push(pg.url()))
const p = await contexto.newPage()
p.on('request', (q) => { if (q.method() === 'POST') posts.push(q.postData()) })
await p.addInitScript(() => { window.__audio = 0; const A = window.AudioContext; window.AudioContext = class extends A { constructor(...a) { super(...a); window.__audio++ } } })
const espera = (js) => p.waitForFunction(js, null, { timeout: 600000, polling: 200 })
const ir = (id) => p.evaluate((i) => document.getElementById(i).scrollIntoView(), id)
await p.goto(url, { waitUntil: 'commit' })
await espera(() => window.__vivo?.fases.exterior)
await ir('caja'); await espera(() => Math.abs(window.__vivo.estado().progreso - 1) < 0.02)
await espera(() => window.__vivo.fases.coches)
await ir('placa'); await espera(() => Math.abs(window.__vivo.estado().progreso - 3) < 0.02)
await p.waitForTimeout(500)
await p.screenshot({ timeout: 240000, path: `${aqui}/${ancho}-7-placa-parada4B.jpg`, type: 'jpeg', quality: 92 })
const r = await p.evaluate(() => {
  const v = window.__vivo
  let placa = null; const luces = new Set()
  v.escena.traverse((o) => { if (o.name === 'placa_whatsapp') placa = o; if (o.material?.name === 'web_luz_calavera') luces.add(o.material) })
  const m = [...luces][0]
  window.__log = []
  let val = m.emissiveIntensity; const base = val, t0 = performance.now()
  Object.defineProperty(m, 'emissiveIntensity', { get: () => val, set(x) { val = x; window.__log.push([Math.round(performance.now() - t0), +x.toFixed(2)]) }, configurable: true })
  const ndc = placa.getWorldPosition(placa.position.clone().set(0, 0, 0)).project(v.cam)
  const meshesConEsaLuz = []; v.escena.traverse((o) => { if (o.material === m) meshesConEsaLuz.push(o.name || o.type) })
  return { luces: luces.size, base, nombreMaterial: m.name, usos: meshesConEsaLuz.length, px: [(ndc.x + 1) / 2 * innerWidth, (1 - ndc.y) / 2 * innerHeight] }
})
const [px, py] = r.px
if (!movil) {
  await p.mouse.move(px - 60, py - 60); await p.mouse.move(px, py, { steps: 4 })
  await p.waitForTimeout(3000)
  r.flash = await p.evaluate(() => window.__log)
}
const pop0 = popups.length, post0 = posts.length
movil ? await p.touchscreen.tap(px, py) : await p.mouse.click(px, py)
await p.waitForTimeout(2500)
r.sonidoOff = { audioContexts: await p.evaluate(() => window.__audio), popups: popups.slice(pop0), eventos: posts.slice(post0) }
await p.click('#sonido')
const pop1 = popups.length, post1 = posts.length
movil ? await p.touchscreen.tap(px, py) : await p.mouse.click(px, py)
await p.waitForTimeout(2500)
r.sonidoOn = { audioContexts: await p.evaluate(() => window.__audio), aria: await p.getAttribute('#sonido', 'aria-pressed'), popups: popups.slice(pop1), eventos: posts.slice(post1) }
// a tap that misses the plate must do nothing
const pop2 = popups.length
movil ? await p.touchscreen.tap(60, 600) : await p.mouse.click(120, 700)
await p.waitForTimeout(1500)
r.tapFuera = { popups: popups.length - pop2 }
writeFileSync(`${aqui}/placa-${ancho}.json`, JSON.stringify(r, null, 1))
console.log(JSON.stringify(r))
await nav.close()
