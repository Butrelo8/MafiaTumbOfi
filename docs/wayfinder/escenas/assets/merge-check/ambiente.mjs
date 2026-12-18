#!/usr/bin/env node
// Ticket 29 on the live /escena/ page: night environment map vs the old studio map, at stops 2 and 4 B.
//   node ambiente.mjs <base url, no trailing slash> <390|1440> <antes|despues> [fotos]
// Without `fotos`: a cold load that records the HDR request (start against the first frame, transfer bytes), the first rAF on which
// scene.environment is set, the number of rendered frames before it, and the longest frame / long task around it (the PMREM conversion).
// With `fotos`: opens /escena/?f=0 (frozen cast, no motion), waits for the environment, hides the page overlays, and screenshots
// #lienzo at stop 2 and stop 4 B with the camera taken from docs/wayfinder/escenas/assets/19-stills/cameras.json (the 'a' views;
// 4 B is 19-stop4-trasera-b-v on the phone and -h on desktop). Saves <ancho>-29-<antes|despues>-parada<2|4b>.png.
// Uses the global playwright. SwiftShader here: frame times are CPU software numbers, not a GPU hitch.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const [base, ancho = '1440', version = 'despues', fotos] = process.argv.slice(2)
if (!base) { console.error('uso: ambiente.mjs <base> <390|1440> <antes|despues> [fotos]'); process.exit(2) }
const ctx = ancho === '390'
  ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }
  : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
const INT = process.env.INTENSIDAD ? Number(process.env.INTENSIDAD) : null
const url = `${base}/escena/${fotos ? '?f=0' : ''}`
const camaras = JSON.parse(readFileSync(`${aqui}/../19-stills/cameras.json`, 'utf8')).stills
const sufijo = ancho === '390' ? 'v' : 'h'
const PARADAS = { '2': camaras[`19-stop2-techo-${sufijo}`], '4b': camaras[`19-stop4-trasera-b-${sufijo}`] }

const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const c = await nav.newContext(ctx)
const p = await c.newPage()
const salida = { url, ancho, version, errores: [], avisos: [] }
p.on('console', (m) => {
  if (m.type() === 'error') salida.errores.push(m.text().slice(0, 300))
  else if (/\[vivo\]|environment|shader|program/i.test(m.text())) salida.avisos.push(`${m.type()}: ${m.text().slice(0, 240)}`)
})
p.on('pageerror', (e) => salida.errores.push(String(e).slice(0, 300)))
if (version === 'sinmapa') await p.route('**/*.hdr', (r) => r.abort())
await p.route('**/wa/**', (r) => r.fulfill({ status: 200, contentType: 'text/plain', body: 'stub' }))

await p.addInitScript(() => {
  window.__rafs = []
  window.__largas = []
  window.__env = null // [performance.now, rAF count] at the first rAF where scene.environment is set
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__largas.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true }) } catch {}
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (cb) => raf((t) => {
    window.__rafs.push(t)
    cb(t)
    if (!window.__env && window.__vivo?.escena?.environment) window.__env = [performance.now(), window.__rafs.length, t]
  })
})

const cdp = await c.newCDPSession(p)
await cdp.send('Network.enable')
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
const reqs = new Map()
cdp.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, { url: e.request.url.replace(/^https?:\/\/[^/]+/, ''), wall: e.wallTime, bytes: 0 }))
cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.fin = e.timestamp } })
cdp.on('Network.responseReceived', (e) => { const r = reqs.get(e.requestId); if (r) r.estado = e.response.status })

const espera = (js, max = 900000) => p.waitForFunction(js, null, { timeout: max, polling: 200 })
const t0 = Date.now()
await p.goto(url, { waitUntil: 'commit' })
await espera(() => document.documentElement.dataset.listo === '1')
salida.primerFrame_ms = Date.now() - t0
const ttff = await p.evaluate(() => window.__vivo.ttff)
await espera(() => window.__vivo.cargado)
salida.cargado_ms = Date.now() - t0
await espera(() => window.__vivo.fases.exterior)
if (version === 'despues') await espera(() => window.__env, 240000)
if (INT !== null) await p.evaluate((i) => { window.__vivo.escena.environmentIntensity = i }, INT)
else await p.waitForTimeout(3000)
// let a few frames pass after the swap so the long frame/task is recorded
await p.waitForFunction(() => window.__rafs.length >= (window.__env?.[1] ?? 0) + 6, null, { timeout: 240000, polling: 250 })
const m = await p.evaluate(() => {
  const rafs = window.__rafs, e = window.__env
  const r = { env: e ? { performance_now: +e[0].toFixed(1), raf_numero: e[1] } : null, ttff: window.__vivo.ttff, rafs_totales: rafs.length, tris: window.__vivo.tris, dpr: window.__vivo.dpr, sondeo: window.__vivo.sondeo, escena_environment: !!window.__vivo.escena.environment, intensidad: window.__vivo.escena.environmentIntensity }
  const primero = rafs.findIndex((t) => t >= window.__vivo.ttff - 50)
  if (e) {
    const k = e[1] - 1 // index of the rAF during which the environment was first seen
    r.frames_con_ambiente_nulo = k // rAF callbacks that ran with environment null (includes the one that set it)
    r.intervalos_alrededor = rafs.slice(Math.max(1, k - 3), k + 5).map((t, j, a) => (j ? +(t - a[j - 1]).toFixed(1) : 0)).slice(1)
    r.intervalo_mayor_tras_env = +Math.max(...rafs.slice(k).map((t, j, a) => (j ? t - a[j - 1] : 0))).toFixed(1)
    r.largas_tras_env = window.__largas.filter(([s, d]) => s + d >= e[0] - 3000 && d > 50).map(([s, d]) => [Math.round(s - e[0]), Math.round(d)])
  }
  const med = rafs.slice(1).map((t, i) => t - rafs[i]).sort((a, b) => a - b)
  r.mediana_intervalo_ms = +med[med.length >> 1].toFixed(1)
  return r
})
Object.assign(salida, m)
const origen = await p.evaluate(() => performance.timeOrigin)
salida.peticiones = [...reqs.values()]
  .filter((r) => /\.hdr|reparto|vivoSecciones|\.bin|\.glb/.test(r.url))
  .map((r) => ({ url: r.url, estado: r.estado, bytes: r.bytes, inicio_ms_tras_primer_frame: Math.round(r.wall * 1000 - (origen + ttff)) }))
salida.hdr_recurso = await p.evaluate(() => { const r = performance.getEntriesByType('resource').find((e) => /\.hdr/.test(e.name)); return r ? { inicio: +r.startTime.toFixed(1), fin: +r.responseEnd.toFixed(1), transfer: r.transferSize, cuerpo: r.encodedBodySize } : null })
const hdr = salida.peticiones.find((r) => /\.hdr/.test(r.url))
salida.hdr = hdr ?? null
if (salida.hdr_recurso) { salida.hdr_inicio_ms_tras_primer_frame = Math.round(salida.hdr_recurso.inicio - ttff); salida.hdr_fin_a_env_ms = salida.env ? Math.round(salida.env.performance_now - salida.hdr_recurso.fin) : null }
if (salida.env) salida.env_ms_tras_primer_frame = Math.round(salida.env.performance_now - ttff)

if (fotos) {
  await p.evaluate(() => { document.querySelectorAll('main, nav, h1, #acciones, #creditos, .apertura').forEach((e) => { e.style.visibility = 'hidden' }) })
  for (const [nombre, cam] of Object.entries(PARADAS)) {
    // The page's own rail is fixed by ?f=0 at the opening key; the stills' cameras are placed directly, like caras.mjs does for the faces.
    await p.evaluate(({ pos: [x, y, z], mira: [a, b, cc], lens, aspect }) => {
      const v = window.__vivo
      v.cam.position.copy = () => v.cam.position.set(x, z, -y)
      v.mira.copy = () => v.mira.set(a, cc, -b)
      const upd = window.__updOrig ?? (window.__updOrig = v.cam.updateProjectionMatrix.bind(v.cam))
      v.cam.updateProjectionMatrix = () => { v.cam.fov = aspect >= 1 ? (2 * Math.atan(18 / lens / aspect) * 180) / Math.PI : (2 * Math.atan(Math.tan(0.75 * Math.atan(18 / lens)) / aspect) * 180) / Math.PI; upd() }
    }, { ...cam, aspect: ctx.viewport.width / ctx.viewport.height })
    const n0 = await p.evaluate(() => window.__rafs.length)
    await p.waitForFunction((n) => window.__rafs.length >= n + 5, n0, { timeout: 240000, polling: 200 })
    await p.locator('#lienzo').screenshot({ timeout: 240000, path: `${aqui}/${ancho}-${process.env.TICKET ?? "29"}-${version}${INT !== null ? '-i' + INT : ''}-parada${nombre}.png`, type: 'png' })
  }
}
await c.close()
await nav.close()
const nombre = `ambiente${process.env.TICKET ? "-r2" : ""}-${ancho}-${version}${INT !== null ? '-i' + INT : ''}${fotos ? '-fotos' : ''}${process.env.RUN ? '-r' + process.env.RUN : ''}`
writeFileSync(`${aqui}/${nombre}.json`, JSON.stringify(salida, null, 1))
console.log(JSON.stringify(salida, null, 1))
