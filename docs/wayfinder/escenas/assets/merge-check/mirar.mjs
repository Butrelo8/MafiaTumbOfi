#!/usr/bin/env node
// Ticket 22 on the live /escena/ page: stop 1 before and after the cast streams in, stop 2, stop 3, with timings at 390 / 1440.
// The roadside (ticket 26) is carretera.mjs, the rear plate (ticket 15) is placa.mjs.
//   node docs/wayfinder/escenas/assets/merge-check/mirar.mjs http://127.0.0.1:8799/escena/
// Writes the JPEGs and mirar.json next to this file (run one viewport at a time: both write mirar.json). Uses the global playwright, like scripts/medir-peso.mjs.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const url = process.argv[2]
if (!url) { console.error('uso: mirar.mjs <url>'); process.exit(2) }
const solo = process.argv[3] // optional: "390" or "1440"

const VISTAS = [
  { nombre: '390', ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } },
  { nombre: '1440', ctx: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } },
].filter((v) => !solo || v.nombre === solo)

const resultado = {}
const navegador = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
for (const { nombre, ctx } of VISTAS) {
  const r = (resultado[nombre] = {})
  const contexto = await navegador.newContext(ctx)
  const solicitudes = [], popups = []
  await contexto.route('**/wa/**', (ruta) => ruta.fulfill({ status: 200, contentType: 'text/plain', body: 'wa stub' }))
  await contexto.route('https://wa.me/**', (ruta) => ruta.fulfill({ status: 200, contentType: 'text/plain', body: 'wa.me stub' }))
  contexto.on('page', (p) => popups.push(p.url()))
  const pagina = await contexto.newPage()
  pagina.on('request', (q) => solicitudes.push({ m: q.method(), u: q.url().replace(/^https?:\/\/[^/]+/, ''), body: q.method() === 'POST' ? q.postData() : undefined }))
  pagina.on('console', (m) => { if (m.type() === 'error') (r.errores ??= []).push(m.text().slice(0, 200)) })
  pagina.on('pageerror', (e) => (r.errores ??= []).push(String(e).slice(0, 200)))
  await pagina.addInitScript(() => {
    window.__audio = 0
    const A = window.AudioContext
    window.AudioContext = class extends A { constructor(...a) { super(...a); window.__audio++ } }
  })
  const foto = (n) => pagina.screenshot({ timeout: 240000, path: `${aqui}/${nombre}-${n}.jpg`, type: 'jpeg', quality: 92 })
  const espera = (js, max = 600000) => pagina.waitForFunction(js, null, { timeout: max, polling: 200 })
  const estado = () => pagina.evaluate(() => { const v = window.__vivo; return { ...v.estado(), fases: v.fases, calls: v.calls, tris: v.tris, dpr: v.dpr } })
  const ir = async (id) => { await pagina.evaluate((i) => document.getElementById(i).scrollIntoView(), id) }

  // 1. stop 1: first frame, then after the cast streams in
  const t0 = Date.now()
  await pagina.goto(url, { waitUntil: 'commit' })
  await espera(() => document.documentElement.dataset.listo === '1')
  r.primerFrame_ms = Date.now() - t0
  await foto('1-parada1-antes')
  r.antes = await estado()
  await espera(() => window.__vivo.fases.reparto)
  r.repartoLlegoA_ms = Date.now() - t0
  await pagina.waitForTimeout(800)
  await foto('2-parada1-despues')

  // 2. the rail holds at a stop until the next cut is in; the traffic cut only starts once the rail is at stop 2
  await espera(() => window.__vivo.fases.exterior)
  r.exterior_ms = Date.now() - t0
  await ir('caja'); await espera(() => Math.abs(window.__vivo.estado().progreso - 1) < 0.02)
  await pagina.waitForTimeout(500); await foto('3-parada2-techo')
  await espera(() => window.__vivo.fases.coches)
  r.coches_ms = Date.now() - t0
  r.despues = await estado()

  // 3. stop 3 windshield, with the roadside in motion
  await ir('gira'); await espera(() => Math.abs(window.__vivo.estado().progreso - 2) < 0.02)
  for (let i = 0; i < 4; i++) { await foto(`4-parada3-marcha-${i}`); await pagina.waitForTimeout(500) }

  r.final = await estado()
  await contexto.close()
}
await navegador.close()
writeFileSync(`${aqui}/mirar.json`, JSON.stringify(resultado, null, 1))
console.log(JSON.stringify(resultado, null, 1))
