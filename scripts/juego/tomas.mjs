#!/usr/bin/env node
// Stills of one moment of a run, the same on every build: Math.random is seeded, the frames are stepped by hand and the truck
// steers itself. Writes <out_dir>/<name>-<metres>-<width>.png and <name>.json (draw calls, triangles, bytes).
//   PW=... CHROME=... WSLENV=PW:CHROME node scripts/juego/tomas.mjs <page url> <out_dir> <name> [metres,...] [widths] [lane]
// With a lane (0 left, 1, 2 right) the truck keeps to it when it can; if it is elsewhere at the mark, the run goes on to the
// next time the same scenery comes round (every `VUELTA` metres).
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'

const [url, out, nombre, metros = '390', anchos = '390,1440', carril = ''] = process.argv.slice(2)
/** Metres driven between two passes of the same scenery: the slice's 384 m of road go by 1.25 times as fast. */
const VUELTA = 307.2
if (!url || !out || !nombre) throw new Error('usage: node scripts/juego/tomas.mjs <page url> <out_dir> <name> [metres,...] [widths]')
mkdirSync(out, { recursive: true })
if (process.platform !== 'win32') {
  const win = (p) => execFileSync('wslpath', ['-w', resolve(p)]).toString().trim()
  execFileSync('node.exe', [win(fileURLToPath(import.meta.url)), url, win(out), nombre, metros, anchos, carril], { stdio: 'inherit' })
  process.exit(0)
}

const { chromium } = createRequire(import.meta.url)(process.env.PW)
const TAMANOS = { 390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 1440: { viewport: { width: 1440, height: 900 } } }
const reloj = () => {
  let semilla = 7, ahora = 1000
  const cola = []
  Math.random = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647
  performance.now = () => ahora
  window.requestAnimationFrame = (f) => cola.push(f)
  window.__cuadro = () => { ahora += 1000 / 60; for (const f of cola.splice(0)) f(ahora) }
}
/** Runs until `meta` metres, clear of the cars, in `preferido` when it can. */
async function avanzar({ meta, preferido, vuelta }) {
  const j = window.__juego
  let tope = meta
  for (let i = 0; i < 60000; i++) {
    const e = j.estado()
    if (e.fase !== 'jugando') break
    if (e.s >= tope) {
      if (preferido === null || e.carril === preferido) break
      tope += vuelta
    }
    // the trailer truck is long: it takes its lane from further off and for longer (older builds have no truck and no `rel`)
    const rel = (o) => j.rel?.(o) ?? o.d - e.s
    const ocupado = (c, hasta) => e.cosas.some((o) => (o.tipo === 'coche' || o.tipo === 'camion') && o.carril === c
      && rel(o) > (o.tipo === 'camion' ? -12 : -5) && rel(o) < hasta + (o.tipo === 'camion' ? 10 : 0))
    const libres = [0, 1, 2].filter((c) => !ocupado(c, 34)).sort((a, b) => Math.abs(a - (preferido ?? e.carril)) - Math.abs(b - (preferido ?? e.carril)))
    const objetivo = libres[0] ?? e.carril, paso = e.carril + Math.sign(objetivo - e.carril)
    if (paso !== e.carril && !ocupado(paso, 12) && i % 14 === 0) dispatchEvent(new KeyboardEvent('keydown', { key: paso < e.carril ? 'ArrowLeft' : 'ArrowRight' }))
    window.__cuadro()
    if (i % 200 === 0) await new Promise((ok) => setTimeout(ok, 0))
  }
  return { fase: j.estado().fase, s: Math.round(j.estado().s), carril: j.estado().carril, ...j.medida }
}

const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--ignore-gpu-blocklist'] })
const informe = {}
for (const w of anchos.split(',')) {
  const ctx = await browser.newContext(TAMANOS[w])
  await ctx.addInitScript(reloj)
  const page = await ctx.newPage()
  const errores = [], bytes = new Map(), nombres = new Map()
  page.on('pageerror', (e) => errores.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()) })
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Network.enable')
  cdp.on('Network.requestWillBeSent', (e) => nombres.set(e.requestId, new URL(e.request.url, url).pathname))
  cdp.on('Network.loadingFinished', (e) => bytes.set(nombres.get(e.requestId), e.encodedDataLength))
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__juego, null, { timeout: 90000, polling: 200 }).catch(async (e) => { console.log(errores, await page.textContent('#jugar')); throw e })
  await page.waitForTimeout(3000) // the night environment
  const r = (informe[w] = { bytes: [...bytes.values()].reduce((a, b) => a + b, 0), tomas: {}, errores })
  await page.evaluate(() => document.getElementById('jugar').click())
  // the roadside's models load once the game starts: the stepped run would outrun them
  await page.waitForFunction(() => window.__juego.props?.(), null, { timeout: 30000, polling: 200 }).catch(() => errores.push('the roadside models never arrived'))
  for (const m of metros.split(',').map(Number).sort((a, b) => a - b)) {
    r.tomas[m] = await page.evaluate(avanzar, { meta: m, preferido: carril === '' ? null : Number(carril), vuelta: VUELTA })
    await page.waitForTimeout(300)
    await page.screenshot({ path: join(out, `${nombre}-${m}-${w}.png`) })
  }
  console.log(nombre, w, JSON.stringify(r))
  await ctx.close()
}
await browser.close()
writeFileSync(join(out, `${nombre}.json`), JSON.stringify(informe, null, 1))
