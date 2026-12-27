#!/usr/bin/env node
// Drives the built /juego/ in the Windows GPU Chrome with real touches and keys, and writes what it measured.
//   bun run build && node scripts/servir-dist.mjs dist 4585      (another shell)
//   PW='E:\tmp\pw-vivo\node_modules\playwright-core' CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe' \
//   WSLENV=PW:CHROME node scripts/juego/probar.mjs http://127.0.0.1:4585 <out_dir> [probar,cuadros,grabar,foto]
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'

const [url, out, que = 'probar,cuadros,grabar'] = process.argv.slice(2)
if (!url || !out) throw new Error('usage: node scripts/juego/probar.mjs <server url> <out_dir> [probar,cuadros,grabar,foto]')
mkdirSync(out, { recursive: true })
if (process.platform !== 'win32') {
  const win = (p) => execFileSync('wslpath', ['-w', resolve(p)]).toString().trim()
  execFileSync('node.exe', [win(fileURLToPath(import.meta.url)), url, win(out), que], { stdio: 'inherit' })
  // the recordings come back as frames with their times: encode them here
  for (const d of readdirSync(out).filter((n) => n.startsWith('.cuadros-'))) {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', join(out, d, 'lista.txt'), '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', join(out, `${d.slice(9)}-partida.mp4`)], { stdio: 'inherit' })
    rmSync(join(out, d), { recursive: true })
  }
  process.exit(0)
}

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW)
const TAMANOS = { 390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 1440: { viewport: { width: 1440, height: 900 } } }
const quiero = new Set(que.split(','))
const informe = {}
let fallos = 0
const exige = (ok, texto) => { if (!ok) { fallos++; console.log('FALLA', texto) } }
const espera = (p, ms) => p.waitForTimeout(ms)

const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--ignore-gpu-blocklist'] })

async function abrir(w, extra = {}, antes) {
  const ctx = await browser.newContext({ ...TAMANOS[w], ...extra })
  if (antes) await ctx.addInitScript(antes)
  const page = await ctx.newPage()
  const errores = [], bytes = new Map()
  page.on('pageerror', (e) => errores.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text() + ' ' + (m.location().url ?? '')) })
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Network.enable')
  const nombres = new Map()
  cdp.on('Network.requestWillBeSent', (e) => nombres.set(e.requestId, new URL(e.request.url, url).pathname))
  cdp.on('Network.loadingFinished', (e) => bytes.set(nombres.get(e.requestId), e.encodedDataLength))
  await page.goto(url + '/juego/', { waitUntil: 'load' })
  await page.waitForFunction(() => window.__juego, null, { timeout: 120000 })
  return { ctx, page, cdp, errores, bytes }
}
const estado = (page) => page.evaluate(() => { const e = window.__juego.estado(); return { ...e, cosas: e.cosas.map((c) => ({ ...c, rel: c.d - e.s })) } })
const medida = (page) => page.evaluate(() => ({ ...window.__juego.medida }))

/** One lane to a side, with a real swipe on a phone and a real key on a desktop. */
async function girar({ page, cdp }, w, lado, comoSea) {
  if (w !== 390) return page.keyboard.press(comoSea ?? (lado < 0 ? 'ArrowLeft' : 'ArrowRight'))
  const p = (x) => [{ x, y: 640 }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p(195) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: p(195 + lado * 40) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: p(195 + lado * 80) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

/** The lane to be in for the next row of cars: a free one (with coins if it can), or a taken one to crash on purpose. */
function meta(e, chocar) {
  const delante = e.cosas.filter((c) => c.tipo === 'coche' && c.rel > -3.9)
  if (!delante.length) return e.carril
  const d = Math.min(...delante.map((c) => c.d)), ocupados = delante.filter((c) => c.d === d).map((c) => c.carril)
  const valen = [0, 1, 2].filter((c) => ocupados.includes(c) === chocar)
  const premio = (c) => e.cosas.filter((x) => x.tipo !== 'coche' && x.carril === c && x.rel > 0 && x.d < d + 3).length
  return valen.sort((a, b) => premio(b) - premio(a) || Math.abs(a - e.carril) - Math.abs(b - e.carril))[0]
}

/** Plays for `ms`, or until the run ends. */
async function jugar(s, w, ms, { chocar = false, cada } = {}) {
  const hasta = Date.now() + ms
  let e = await estado(s.page)
  while (Date.now() < hasta && e.fase === 'jugando') {
    const objetivo = meta(e, chocar)
    if (objetivo !== e.carril) await girar(s, w, Math.sign(objetivo - e.carril))
    await espera(s.page, 40)
    e = await estado(s.page)
    await cada?.(e)
  }
  return e
}

const pulsar = (s, w, selector) => (w === 390 ? s.page.tap(selector) : s.page.click(selector))
const alFin = (page) => page.waitForFunction(() => window.__juego.estado().fase === 'fin', null, { timeout: 30000 })

for (const w of [390, 1440]) {
  const r = (informe[w] = {})
  if (quiero.has('foto')) {
    const s = await abrir(w)
    await espera(s.page, 3000)
    await s.page.screenshot({ path: join(out, `${w}-inicio.png`) })
    await pulsar(s, w, '#jugar')
    await espera(s.page, 2500)
    await s.page.screenshot({ path: join(out, `${w}-jugando.png`) })
    r.foto = { ...(await medida(s.page)), errores: s.errores }
    await s.ctx.close()
  }
  if (quiero.has('probar')) {
    const s = await abrir(w)
    const { page } = s
    await espera(page, 3000)
    r.bytes = [...s.bytes.values()].reduce((a, b) => a + b, 0)
    r.peticiones = Object.fromEntries([...s.bytes].sort((a, b) => b[1] - a[1]))
    if (w === 390) exige(r.bytes < 3_000_000, `${w}: ${r.bytes} bytes`)
    r.gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x.UNMASKED_RENDERER_WEBGL) })
    exige(!/swiftshader/i.test(r.gpu), 'software renderer')
    await page.screenshot({ path: join(out, `${w}-inicio.png`) })
    await pulsar(s, w, '#jugar')
    // each way, to the edge and back
    const pasos = []
    for (const lado of [-1, -1, 1, 1, 1, -1]) {
      await girar(s, w, lado)
      await espera(page, 120)
      pasos.push((await estado(page)).carril)
    }
    exige(pasos.join() === '0,0,1,2,2,1', `${w}: ${w === 390 ? 'swipes' : 'arrows'} gave lanes ${pasos}`)
    if (w === 390) {
      await page.touchscreen.tap(60, 600); await espera(page, 120)
      const a = (await estado(page)).carril
      await page.touchscreen.tap(330, 600); await espera(page, 120)
      r.toques = [a, (await estado(page)).carril]
      exige(r.toques.join() === '0,1', `${w}: taps gave lanes ${r.toques}`)
    } else {
      await girar(s, w, -1, 'a'); await espera(page, 120)
      const a = (await estado(page)).carril
      await girar(s, w, 1, 'd'); await espera(page, 120)
      r.letras = [a, (await estado(page)).carril]
      exige(r.letras.join() === '0,1', `${w}: A and D gave lanes ${r.letras}`)
    }
    // the page hidden pauses, and nothing moves until Seguir
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) })
    const pausado = (await estado(page)).s
    await espera(page, 800)
    exige((await estado(page)).fase === 'pausa' && (await estado(page)).s === pausado, `${w}: hiding the tab does not pause`)
    await page.screenshot({ path: join(out, `${w}-pausa.png`) })
    await page.evaluate(() => { delete document.hidden })
    await pulsar(s, w, '#seguir')

    // five runs, each played and then crashed on purpose, then played again from the end screen
    r.carreras = []
    for (let n = 0; n < 6; n++) {
      let tomada = false
      const e = await jugar(s, w, n === 0 ? 45000 : 6000, { cada: async (x) => { if (n === 0 && !tomada && x.s > 250) { tomada = true; await page.screenshot({ path: join(out, `${w}-jugando.png`) }) } } })
      const m = await medida(page)
      exige(e.fase === 'jugando', `${w}: run ${n} crashed while steering clear at ${e.s.toFixed(0)} m`)
      await jugar(s, w, 15000, { chocar: true })
      await alFin(page)
      const f = await estado(page)
      r.carreras.push({ metros: Math.round(f.s), puntos: f.puntos, record: f.record, geometrias: m.geometrias, texturas: m.texturas, calls: m.calls, tris: m.tris })
      if (n === 0) await page.screenshot({ path: join(out, `${w}-fin.png`) })
      if (n < 5) await pulsar(s, w, '#otra')
    }
    exige(r.carreras[0].puntos > 0, `${w}: nothing collected`)
    exige(new Set(r.carreras.slice(1).map((c) => c.texturas)).size === 1, `${w}: textures grow between runs`)
    exige(r.carreras.at(-1).geometrias <= Math.max(...r.carreras.slice(0, 3).map((c) => c.geometrias)), `${w}: geometries grow between runs`)
    const guardado = await page.evaluate(() => Number(localStorage.getItem('juego_record')))
    exige(guardado === Math.max(...r.carreras.map((c) => c.puntos)), `${w}: stored record ${guardado}`)
    r.errores = s.errores
    exige(!s.errores.length, `${w}: ${s.errores.join(' | ')}`)
    await s.ctx.close()

    // a blocked store, and Reduce Motion
    const b = await abrir(w, { reducedMotion: 'reduce' }, () => { for (const k of ['getItem', 'setItem']) Storage.prototype[k] = () => { throw new DOMException('blocked', 'SecurityError') } })
    await pulsar(b, w, '#jugar')
    await jugar(b, w, 4000)
    await jugar(b, w, 15000, { chocar: true })
    await alFin(b.page)
    r.sinAlmacen = { errores: b.errores, fase: (await estado(b.page)).fase }
    exige(!b.errores.length, `${w}: blocked store: ${b.errores.join(' | ')}`)
    await b.ctx.close()
  }
  if (quiero.has('cuadros')) {
    for (const [nombre, freno] of [['libre', 1], ['cpu4', 4]]) {
      if (freno > 1 && w !== 390) continue
      const s = await abrir(w)
      await s.cdp.send('Emulation.setCPUThrottlingRate', { rate: freno })
      await espera(s.page, 2000)
      await pulsar(s, w, '#jugar')
      await jugar(s, w, 30000)
      const t = (await s.page.evaluate(() => window.__juego.tiempos)).slice(30).sort((a, b) => a - b)
      const m = await medida(s.page)
      r[`cuadros_${nombre}`] = { n: t.length, mediana: +t[t.length >> 1].toFixed(1), p95: +t[Math.floor(t.length * 0.95)].toFixed(1), peor: +t.at(-1).toFixed(1), calls: m.calls, tris: m.tris, dpr: m.dpr }
      await s.ctx.close()
    }
  }
  if (quiero.has('grabar')) {
    // Chrome's own screencast (Playwright's recorder needs an ffmpeg that is not installed)
    const s = await abrir(w), cuadros = []
    s.cdp.on('Page.screencastFrame', (f) => {
      cuadros.push({ t: f.metadata.timestamp, data: f.data })
      s.cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
    })
    const { width, height } = TAMANOS[w].viewport, escala = w === 390 ? 2 : 1
    await s.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: width * escala, maxHeight: height * escala, everyNthFrame: 3 })
    await espera(s.page, 1500)
    await pulsar(s, w, '#jugar')
    const jugada = await jugar(s, w, 17000)
    await jugar(s, w, 8000, { chocar: true })
    await espera(s.page, 2000)
    await s.cdp.send('Page.stopScreencast')
    const dir = join(out, `.cuadros-${w}`)
    mkdirSync(dir, { recursive: true })
    const lista = cuadros.map((c, i) => {
      writeFileSync(join(dir, `${i}.jpg`), Buffer.from(c.data, 'base64'))
      return `file '${i}.jpg'\nduration ${((cuadros[i + 1]?.t ?? c.t + 0.5) - c.t).toFixed(4)}`
    })
    writeFileSync(join(dir, 'lista.txt'), lista.join('\n'))
    r.video = { cuadros: cuadros.length, segundos: +(cuadros.at(-1).t - cuadros[0].t).toFixed(1), metrosSinChocar: Math.round(jugada.s) }
    await s.ctx.close()
  }
  console.log(w, JSON.stringify(r))
}
await browser.close()
writeFileSync(join(out, `informe-${[...quiero].join('-')}.json`), JSON.stringify(informe, null, 1))
console.log(fallos ? `${fallos} checks failed` : 'all checks passed')
process.exitCode = fallos ? 1 : 0
