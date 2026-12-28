#!/usr/bin/env node
// Drives the built /juego/ in the Windows GPU Chrome with real touches and keys, and writes what it measured.
//   bun run build && node scripts/servir-dist.mjs dist 4585      (another shell)
//   PW='E:\tmp\pw-vivo\node_modules\playwright-core' CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe' \
//   WSLENV=PW:CHROME node scripts/juego/probar.mjs http://127.0.0.1:4585 <out_dir> [probar,plaza,camion,cuadros,grabar,foto]
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'

const [url, out, que = 'probar,plaza,camion,cuadros,grabar'] = process.argv.slice(2)
if (!url || !out) throw new Error('usage: node scripts/juego/probar.mjs <server url> <out_dir> [probar,plaza,camion,cuadros,grabar,foto]')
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
/** The models that only come once a game starts. */
const MODELOS = /(tacos|caseta|llantera|trailer|casa-[a-e]|aviso|tiendita|capilla|barda|tinaco-torre|poste|espectacular|milpa|vacas|troje)\.glb|portada\.webp/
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
const estado = (page) => page.evaluate(() => { const e = window.__juego.estado(); return { ...e, cosas: e.cosas.map((c) => ({ ...c, rel: window.__juego.rel(c) })) } })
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

/** The lane to be in for the next row of cars: a free one (with coins if it can), or a taken one to crash on purpose.
 * With no car ahead, `preferido`. */
function meta(e, chocar, preferido) {
  const delante = e.cosas.filter((c) => c.tipo === 'coche' && c.rel > -3.9)
  const d = delante.length ? Math.min(...delante.map((c) => c.d)) : Infinity
  // the trailer truck takes the right lane from when its tail is near the next cars until the player is past its nose
  const camion = e.cosas.some((c) => c.tipo === 'camion' && c.rel > -12 && c.rel - 8 < Math.min(30, d - e.s + 6))
  if (!delante.length) return camion && !chocar && (preferido ?? e.carril) === 2 ? 1 : preferido ?? e.carril
  const ocupados = delante.filter((c) => c.d === d).map((c) => c.carril)
  const valen = [0, 1, 2].filter((c) => (ocupados.includes(c) || (camion && c === 2)) === chocar)
  const premio = (c) => e.cosas.filter((x) => x.tipo !== 'coche' && x.tipo !== 'camion' && x.carril === c && x.rel > 0 && x.d < d + 3).length
  // none: the truck is still alongside and the cars further off take both other lanes, so wait where it is for the truck to pass
  return valen.sort((a, b) => premio(b) - premio(a) || Math.abs(a - e.carril) - Math.abs(b - e.carril))[0] ?? (e.carril === 2 ? 1 : e.carril)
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
  // the toll plaza, crossed in each lane with a swipe made beside its islands; the last run goes on to the taco trailer
  if (quiero.has('plaza')) {
    r.plaza = []
    for (const carril of [0, 1, 2]) {
      const s = await abrir(w)
      await espera(s.page, 1500)
      const antes = [...s.bytes.keys()].filter((n) => MODELOS.test(n))
      exige(!antes.length, `${w}: ${antes} requested before Jugar`)
      await pulsar(s, w, '#jugar')
      const { ENTRA, SALE, LIBRE, VUELTA } = await s.page.evaluate(() => window.__juego.plaza)
      const listos = await s.page.waitForFunction(() => window.__juego.props(), null, { timeout: 20000 }).then(() => true, () => false)
      exige(listos, `${w}: the roadside models never arrived`)
      const datos = { carril, calls: 0, dentro: 0, gesto: null, despues: null }
      const hasta = carril === 2 ? VUELTA + 70 : LIBRE.hasta + 15
      const lado = carril === 2 ? -1 : 1
      let e = await estado(s.page)
      while (e.fase === 'jugando' && e.s < hasta) {
        const cerca = e.s > LIBRE.desde && e.s < SALE + 1
        // once the last row before the free stretch is passed, into the lane under test; past it, clear of the cars again
        const objetivo = e.s > LIBRE.desde + 8 && e.s < SALE + 4 ? carril : meta(e, false)
        // beside the islands: one swipe, which must wait for the way out
        if (e.s > ENTRA + 2 && e.s < SALE - 4 && !datos.gesto) {
          await girar(s, w, lado)
          datos.gesto = { s: Math.round(e.s), carril: e.carril }
        } else if (objetivo !== e.carril && !(e.s > ENTRA - 12 && e.s < SALE + 6)) await girar(s, w, Math.sign(objetivo - e.carril))
        await espera(s.page, 40)
        e = await estado(s.page)
        datos.calls = Math.max(datos.calls, (await medida(s.page)).calls)
        if (cerca) exige(!e.cosas.some((c) => c.d > LIBRE.desde && c.d < LIBRE.hasta), `${w}: something in the plaza's stretch at ${e.s.toFixed(0)} m`)
        if (e.s > ENTRA && e.s < SALE) {
          datos.dentro++
          exige(e.carril === carril && Math.abs(e.x - (carril - 1) * 3.495) < 0.05, `${w}: lane ${carril}: at x ${e.x.toFixed(2)} beside the islands (${e.s.toFixed(0)} m)`)
        }
        if (datos.gesto && !datos.despues && e.carril !== datos.gesto.carril) datos.despues = { s: Math.round(e.s), carril: e.carril }
      }
      datos.metros = Math.round(e.s)
      exige(e.fase === 'jugando', `${w}: lane ${carril}: crashed at ${e.s.toFixed(0)} m`)
      exige(datos.dentro > 5, `${w}: lane ${carril}: never seen beside the islands`)
      exige(datos.despues?.s >= Math.floor(SALE) && datos.despues.carril === carril + lado, `${w}: lane ${carril}: the held swipe gave ${JSON.stringify(datos.despues)}`)
      exige(datos.calls < 110, `${w}: ${datos.calls} draw calls`)
      exige(!s.errores.length, `${w}: ${s.errores.join(' | ')}`)
      r.plaza.push(datos)
      await s.ctx.close()
    }
    // with every model lost there is no plaza: a swipe where it would stand moves at once
    const s = await abrir(w)
    await s.page.route(MODELOS, (ruta) => ruta.abort())
    await pulsar(s, w, '#jugar')
    const { ENTRA, SALE } = await s.page.evaluate(() => window.__juego.plaza)
    let e = await estado(s.page), gesto = null
    while (e.fase === 'jugando' && e.s < SALE + 15) {
      if (!gesto && e.s > ENTRA + 2) {
        const lado = e.carril === 2 ? -1 : 1, antes = e.carril, en = e.s
        await girar(s, w, lado)
        await espera(s.page, 120)
        e = await estado(s.page)
        gesto = { s: Math.round(en), de: antes, a: e.carril, pedido: antes + lado }
        continue
      }
      const objetivo = meta(e, false)
      if (objetivo !== e.carril) await girar(s, w, Math.sign(objetivo - e.carril))
      await espera(s.page, 40)
      e = await estado(s.page)
    }
    exige(e.fase === 'jugando', `${w}: without models: crashed at ${e.s.toFixed(0)} m`)
    exige(gesto && gesto.s < SALE && gesto.a === gesto.pedido, `${w}: without models the swipe gave ${JSON.stringify(gesto)}`)
    const otros = s.errores.filter((t) => !/ERR_FAILED|roadside models/.test(t))
    exige(!otros.length, `${w}: without models: ${otros.join(' | ')}`)
    r.sinModelos = gesto
    exige(!e.cosas.some((c) => c.tipo === 'camion'), `${w}: a trailer truck with no model`)
    await s.ctx.close()
  }
  // a long run among the trailer trucks: each passed, its lane to itself, never two
  if (quiero.has('camion')) {
    const s = await abrir(w)
    await pulsar(s, w, '#jugar')
    const vistos = new Set(), datos = { pasados: 0, calls: 0, metros: 0, alLado: 0 }
    const e = await jugar(s, w, 170000, { cada: async (x) => {
      const camiones = x.cosas.filter((c) => c.tipo === 'camion')
      exige(camiones.filter((c) => c.rel > -20 && c.rel < 200).length < 2, `${w}: two trucks at once at ${x.s.toFixed(0)} m`)
      for (const t of camiones) {
        if (Math.abs(t.rel) < 9) datos.alLado++
        if (t.rel < -10.5 && !vistos.has(t.d)) { vistos.add(t.d); datos.pasados++ }
        const encima = x.cosas.filter((c) => c !== t && c.carril === t.carril && c.rel > -16 && c.rel < 200 && Math.abs(c.rel - t.rel) < 9)
        exige(!encima.length, `${w}: ${encima.map((c) => c.tipo)} inside the truck at ${x.s.toFixed(0)} m`)
      }
      datos.calls = Math.max(datos.calls, (await medida(s.page)).calls)
    } })
    datos.metros = Math.round(e.s)
    exige(e.fase === 'jugando', `${w}: among the trucks: crashed at ${e.s.toFixed(0)} m`)
    exige(datos.pasados >= 5 && datos.alLado > 5, `${w}: only ${datos.pasados} trucks passed`)
    exige(datos.calls <= 110, `${w}: ${datos.calls} draw calls among the trucks`)
    exige(!s.errores.length, `${w}: ${s.errores.join(' | ')}`)
    r.camion = datos
    await s.ctx.close()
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
