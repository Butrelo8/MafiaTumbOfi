#!/usr/bin/env node
// Ticket 27 on the live /escena/ page: KTX2 vs WebP on the streamed cast faces.
//   node caras.mjs <base url, no trailing slash> <390|1440> <ktx2|webp|bc7|sinsoporte|bloqueado> [fijo]
// ktx2       /escena/            the trial path
// webp       /escena/?caras=webp the control
// sinsoporte the trial URL with every compressed-texture WebGL extension hidden (a renderer with no KTX2 target): must fall back to WebP
// bc7        the trial URL with ASTC / ETC / S3TC hidden, so the transcoder targets BC7 (a desktop GPU)
// bloqueado  the trial URL with reparto-ktx2.glb aborted (load failure): must fall back to WebP
// Without `fijo`: cold load, records the cast / Basis requests with bytes and start time against the first frame, the vivo:caras-upload
// marker with its detail, and the frames around it (own rAF log). With `fijo` (adds ?f=0): hides the page overlays, then
// frames each member's face with the ticket's encuadrarCara and saves #lienzo as <ancho>-27-<formato>-<miembro>.png.
// Uses the global playwright. Software GL (SwiftShader) here: the upload hitch is CPU wall time, not a GPU number.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const [base, ancho = '1440', formato = 'ktx2', fijo] = process.argv.slice(2)
if (!base) { console.error('uso: caras.mjs <base> <390|1440> <ktx2|webp|bc7|sinsoporte|bloqueado> [fijo]'); process.exit(2) }
const ctx = ancho === '390'
  ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }
  : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
const query = [fijo ? 'f=0' : '', formato === 'webp' ? 'caras=webp' : ''].filter(Boolean).join('&')
const url = `${base}/escena/${query ? '?' + query : ''}`
const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const c = await nav.newContext(ctx)
const p = await c.newPage()
const salida = { url, ancho, formato, errores: [], avisos: [], peticiones: [] }
p.on('console', (m) => {
  if (m.type() === 'error') salida.errores.push(m.text().slice(0, 300))
  else if (/\[vivo\]|KTX2|ktx2/i.test(m.text())) salida.avisos.push(`${m.type()}: ${m.text().slice(0, 300)}`)
})
p.on('pageerror', (e) => salida.errores.push(String(e).slice(0, 300)))
await p.route('**/wa/**', (r) => r.fulfill({ status: 200, contentType: 'text/plain', body: 'stub' }))
if (formato === 'bloqueado') await p.route('**/reparto-ktx2.glb', (r) => r.abort())

await p.addInitScript((ocultar) => {
  window.__rafs = []
  window.__largas = []
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__largas.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true }) } catch {}
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (cb) => raf((t) => { window.__rafs.push(t); cb(t) })
  if (ocultar) {
    const re = new RegExp(ocultar, 'i')
    const get = WebGL2RenderingContext.prototype.getExtension
    WebGL2RenderingContext.prototype.getExtension = function (n) { return re.test(n) ? null : get.call(this, n) }
    const lista = WebGL2RenderingContext.prototype.getSupportedExtensions
    WebGL2RenderingContext.prototype.getSupportedExtensions = function () { return (lista.call(this) ?? []).filter((n) => !re.test(n)) }
  }
}, formato === 'sinsoporte' ? 'texture_compression|compressed_texture' : formato === 'bc7' ? 'compressed_texture_(astc|etc|etc1|pvrtc|s3tc)' : '')

// bytes per request from the protocol, with the time each part arrived, split at the first frame like scripts/medir-peso.mjs
const cdp = await c.newCDPSession(p)
await cdp.send('Network.enable')
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
const reqs = new Map()
cdp.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, { url: e.request.url.replace(/^https?:\/\/[^/]+/, ''), t: e.timestamp, wall: e.wallTime, bytes: 0 }))
cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.fin = e.timestamp } })

const espera = (js, max = 900000) => p.waitForFunction(js, null, { timeout: max, polling: 200 })
const t0 = Date.now()
await p.goto(url, { waitUntil: 'commit' })
await espera(() => document.documentElement.dataset.listo === '1')
salida.primerFrame_ms = Date.now() - t0
const ttff = await p.evaluate(() => window.__vivo.ttff) // performance.now at first frame
await espera(() => window.__vivo.cargado)
salida.cargado_ms = Date.now() - t0
await espera(() => window.__vivo.fases.exterior)

await p.waitForFunction(() => { const m = performance.getEntriesByName('vivo:caras-upload')[0]; return m && window.__rafs.filter((t) => t >= m.startTime).length >= 20 }, null, { timeout: 240000, polling: 250 })
const m = await p.evaluate(() => {
  const marca = performance.getEntriesByName('vivo:caras-upload')[0]
  const rafs = window.__rafs
  let frames = null
  if (marca) {
    const ini = marca.startTime, fin = marca.startTime + marca.duration
    // frame interval i = rafs[i] - rafs[i-1]; "spanning" = the interval whose end is the first rAF after the marker starts
    const k = rafs.findIndex((t) => t >= ini)
    const cerca = rafs.slice(Math.max(1, k - 30), k + 1).map((t, j, a) => (j ? t - a[j - 1] : 0)).slice(1)
    const win = rafs.map((t, i) => ({ i, t, d: i ? t - rafs[i - 1] : 0 })).filter((x) => x.i && x.t >= ini && x.t <= ini + 10000)
    const orden = win.map((x) => x.d).sort((a, b) => b - a)
    const calma = rafs.map((t, i) => (i ? t - rafs[i - 1] : 0)).filter((d, i) => d && rafs[i] > ini + 10000).sort((a, b) => a - b)
    frames = {
      grandes_tras_marca: win.filter((x) => x.d > 50).map((x) => [Math.round(x.t - ini), +x.d.toFixed(1)]),
      ventana_max_ms: +(orden[0] ?? 0).toFixed(1), ventana_top3_ms: orden.slice(0, 3).map((x) => +x.toFixed(1)), ventana_mayores_de_50: orden.filter((x) => x > 50).length,
      ventana_mayor_en_ms_tras_marca: win.length ? +(win.reduce((a, b) => (b.d > a.d ? b : a)).t - ini).toFixed(0) : null,
      mediana_calma_ms: calma.length ? +calma[calma.length >> 1].toFixed(1) : null,
      abarca_ms: k > 0 ? +(rafs[k] - rafs[k - 1]).toFixed(1) : null,
      siguiente_ms: rafs[k + 1] ? +(rafs[k + 1] - rafs[k]).toFixed(1) : null,
      siguiente2_ms: rafs[k + 2] ? +(rafs[k + 2] - rafs[k + 1]).toFixed(1) : null,
      mediana_previa_ms: cerca.length ? +[...cerca].sort((a, b) => a - b)[cerca.length >> 1].toFixed(1) : null,
      mas_larga_en_ventana_ms: +Math.max(...rafs.map((t, i) => (i && t >= ini - 1 && rafs[i - 1] <= fin ? t - rafs[i - 1] : 0))).toFixed(1),
    }
  }
  return {
    marca: marca ? { inicio: +marca.startTime.toFixed(1), duracion_ms: +marca.duration.toFixed(2), detail: marca.detail } : null,
    frames,
    largas_tras_marca: marca ? window.__largas.filter(([s, d]) => s + d >= marca.startTime && d > 50).map(([s, d]) => [Math.round(s - marca.startTime), Math.round(d)]) : null,
    frames_tras_marca: marca ? rafs.filter((t) => t >= marca.startTime).length : 0,
    fases: window.__vivo.fases,
    ttff: window.__vivo.ttff,
    tris: window.__vivo.tris,
  }
})
Object.assign(salida, m)
// start of each request in ms relative to the first frame: use the page clock (timeOrigin + ttff)
const origen = await p.evaluate(() => performance.timeOrigin)
salida.peticiones = [...reqs.values()]
  .filter((r) => /reparto|basis|vivoCaras|vivoSecciones/.test(r.url))
  .map((r) => ({ url: r.url, bytes: r.bytes, inicio_ms_tras_primer_frame: Math.round(r.wall * 1000 - (origen + ttff)) }))

if (fijo) {
  await p.evaluate(async () => {
    const v = window.__vivo
    const { banda } = await fetch('/vivo/vivo.json').then((r) => r.json())
    document.querySelectorAll('main, nav, h1, #acciones, #creditos, .apertura').forEach((e) => { e.style.visibility = 'hidden' })
    const updateProjection = v.cam.updateProjectionMatrix.bind(v.cam)
    const miembros = ['manager', 'hector', 'alejandro', 'diego']
    window.encuadrarCara = (i) => {
      const { pos: [x, y, z], mira: [a, b, cc] } = banda[i]
      v.escena.traverse((o) => { if (o.isMesh) o.visible = o.name.startsWith(miembros[i] + '_v5') })
      v.cam.position.copy = () => v.cam.position.set(x, z, -y)
      v.mira.copy = () => v.mira.set(a, cc + (i === 1 ? 0.21 : 0.08), -b)
      v.cam.updateProjectionMatrix = () => { v.cam.fov = 48; updateProjection() }
    }
  })
  salida.mapas = await p.evaluate(() => {
    const out = []
    window.__vivo.escena.traverse((o) => { const m = o.material; if (m?.name?.startsWith('tripo_material_') && m.map && !out.some((x) => x.n === m.name)) out.push({ n: m.name, formato: m.map.format, mips: m.map.mipmaps?.length ?? 0, w: m.map.image?.width ?? null, comprimida: !!m.map.isCompressedTexture }) })
    return out
  })
  const nombres = ['manager', 'hector', 'alejandro', 'diego']
  for (let i = 0; i < 4; i++) {
    await p.evaluate((k) => window.encuadrarCara(k), i)
    const n0 = await p.evaluate(() => window.__rafs.length)
    await p.waitForFunction((n) => window.__rafs.length >= n + 4, n0, { timeout: 240000, polling: 200 })
    // the same canvas pixels the viewer sees: node screenshot of #lienzo
    await p.locator('#lienzo').screenshot({ timeout: 240000, path: `${aqui}/${ancho}-27-${formato}-${nombres[i]}.png`, type: 'png' })
  }
}
await c.close()
await nav.close()
const nombre = `caras-${ancho}-${formato}${fijo ? '-fijo' : ''}${process.env.RUN ? '-r' + process.env.RUN : ''}`
writeFileSync(`${aqui}/${nombre}.json`, JSON.stringify(salida, null, 1))
console.log(JSON.stringify(salida, null, 1))
