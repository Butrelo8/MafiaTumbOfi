#!/usr/bin/env node
// Ticket 46 on the live page: stop 4 (rear B) with the mounted plate and the WhatsApp cue. Screenshot, the cue and label state,
// then ticket 15's re-check: tap with sound off (no AudioContext) and on (one), the /wa popup, the /e wa_click, a miss does nothing.
//   node placa.mjs <url> <390|1440> [tag]      writes <tag>-<width>.jpg and <tag>-<width>.json next to this file
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const [url, ancho = '1440', etiqueta = 'despues'] = process.argv.slice(2)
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
const errores = []
p.on('pageerror', (e) => errores.push(e.message))
await p.addInitScript(() => { window.__audio = 0; const A = window.AudioContext; window.AudioContext = class extends A { constructor(...a) { super(...a); window.__audio++ } } })
const espera = (js, arg) => p.waitForFunction(js, arg ?? null, { timeout: 600000, polling: 200 })
const ir = (id) => p.evaluate((i) => document.getElementById(i).scrollIntoView(), id)
const cue = () => p.evaluate(() => {
  const c = document.getElementById('placa-cue'), r = c.getBoundingClientRect(), e = getComputedStyle(c)
  const b = document.getElementById('placa-whatsapp'), br = b.getBoundingClientRect()
  return { texto: c.textContent, hidden: c.hidden, visibility: e.visibility, display: e.display, caja: [r.left, r.top, r.right, r.bottom].map(Math.round),
    etiquetaBoton: b.innerText.trim(), botonCaja: [br.left, br.top, br.right, br.bottom].map(Math.round), dataPlaca: document.documentElement.dataset.placa,
    cuerpoTop: Math.round(document.querySelector('#gira .cuerpo').getBoundingClientRect().top) }
})
await p.goto(url + (url.includes('?') ? '' : '?f=0'), { waitUntil: 'commit' })
await espera(() => window.__vivo?.fases.exterior)
await ir('caja'); await espera(() => Math.abs(window.__vivo.estado().progreso - 1) < 0.02)
await espera(() => window.__vivo.fases.coches)
const r = { enParada3: await cue() } // stop 3 (Redes): the cue must be hidden
await ir('gira'); await espera(() => Math.abs(window.__vivo.estado().progreso - 3) < 0.02)
await p.waitForTimeout(800)
r.enParada4 = await cue()
await p.screenshot({ timeout: 240000, path: `${aqui}/${etiqueta}-${ancho}.jpg`, type: 'jpeg', quality: 80 })
const pos = await p.evaluate(() => {
  const v = window.__vivo
  let placa = null
  v.escena.traverse((o) => { if (o.name === 'placa_whatsapp') placa = o })
  const ndc = placa.getWorldPosition(placa.position.clone().set(0, 0, 0)).project(v.cam)
  return [(ndc.x + 1) / 2 * innerWidth, (1 - ndc.y) / 2 * innerHeight]
})
const [px, py] = pos; r.px = pos
const pop0 = popups.length, post0 = posts.length
movil ? await p.touchscreen.tap(px, py) : await p.mouse.click(px, py)
await p.waitForTimeout(2500)
r.sonidoOff = { audioContexts: await p.evaluate(() => window.__audio), popups: popups.slice(pop0), eventos: posts.slice(post0) }
r.trasToque = await cue() // the cue is gone after the first tap
await p.click('#sonido')
const pop1 = popups.length, post1 = posts.length
movil ? await p.touchscreen.tap(px, py) : await p.mouse.click(px, py)
await p.waitForTimeout(2500)
r.sonidoOn = { audioContexts: await p.evaluate(() => window.__audio), popups: popups.slice(pop1), eventos: posts.slice(post1) }
const pop2 = popups.length
movil ? await p.touchscreen.tap(60, 600) : await p.mouse.click(120, 700)
await p.waitForTimeout(1500)
r.tapFuera = { popups: popups.length - pop2 }
r.errores = errores
writeFileSync(`${aqui}/${etiqueta}-${ancho}.json`, JSON.stringify(r, null, 1))
console.log(JSON.stringify(r))
await nav.close()
