#!/usr/bin/env node
// Ticket 47: screenshots and numbers of the instrument glass in the built scene, on the Windows GPU.
//   bun run build && node scripts/servir-dist.mjs dist 4741      (another shell)
//   PW=E:\tmp\pw-vivo\node_modules\playwright-core CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe" \
//   WSLENV=PW:CHROME node scripts/vivo-tablero-tomas.mjs http://127.0.0.1:4741/escena/ <out_dir> [widths] [video]
// Under WSL it re-runs itself in Windows node. Per width: at rest, both ends of the sway, both sides of the cut to stop 2, stop 2
// and the way back; draw calls, the opening offset and what one redraw of the dial costs. `video` also records 12 s of stop 1
// at 390 (<out_dir>/stop1-390.mp4, from the browser's own screencast).
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'

const [url, out, anchos = '360,390,768,1440', video] = process.argv.slice(2)
if (!url || !out) throw new Error('usage: node scripts/vivo-tablero-tomas.mjs <scene url> <out_dir> [widths] [video]')
mkdirSync(out, { recursive: true })

if (process.platform !== 'win32') {
  const win = (p) => execFileSync('wslpath', ['-w', resolve(p)]).toString().trim()
  execFileSync('node.exe', [win(fileURLToPath(import.meta.url)), url, win(out), anchos, video ?? ''], { stdio: 'inherit' })
  if (video) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-i', join(out, 'cuadros.txt'), '-vf', 'fps=30,format=yuv420p', join(out, 'stop1-390.mp4')], { stdio: 'inherit' })
  if (video) rmSync(join(out, 'cuadros'), { recursive: true })
  if (video) rmSync(join(out, 'cuadros.txt'))
  process.exit(0)
}

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW)
const movil = { deviceScaleFactor: 3, isMobile: true, hasTouch: true }
const SIZES = { 360: { viewport: { width: 360, height: 780 }, ...movil }, 390: { viewport: { width: 390, height: 844 }, ...movil }, 768: { viewport: { width: 768, height: 1024 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 1440: { viewport: { width: 1440, height: 900 } } }
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--ignore-gpu-blocklist'] })
const listo = () => window.__vivo?.cargado && window.__vivo.escena.getObjectByName('pantalla-release')?.parent
  && (window.__vivo.telefono || window.__vivo.bloom) && getComputedStyle(document.querySelector('#lienzo')).opacity === '1'
const informe = []
const errores = []
async function abrir(opciones, query) {
  const ctx = await browser.newContext(opciones)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errores.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errores.push(m.text()) })
  await page.goto(`${url}${query}`, { waitUntil: 'load' })
  await page.waitForFunction(listo, null, { timeout: 180000 })
  await page.waitForTimeout(2500)
  return { ctx, page }
}
const ir = async (page, p) => {
  await page.evaluate((p) => {
    const s = [...document.querySelectorAll('main section')], i = Math.min(Math.floor(p), s.length - 2), u = p - i
    scrollTo(0, s[i].offsetTop + (s[i + 1].offsetTop - s[i].offsetTop) * u)
  }, p)
  await page.waitForFunction((p) => Math.abs(window.__vivo.estado().progreso - p) < 0.02, p, { timeout: 60000, polling: 100 })
  await page.waitForTimeout(900)
}

for (const w of anchos.split(',').map(Number)) {
  const { ctx, page } = await abrir(SIZES[w], '?f=0')
  const foto = (nombre) => page.screenshot({ path: join(out, `${w}-${nombre}.png`) })
  const datos = await page.evaluate(() => {
    const v = window.__vivo, t = v.escena.getObjectByName('tablero')
    return { calls: v.calls, telefono: v.telefono, vista: v.cam.view?.enabled ? v.cam.view.offsetY : 0, cam: v.cam.position.toArray(),
      textura: [t.material.emissiveMap.image.width, t.material.emissiveMap.image.height] }
  })
  await foto('reposo')
  // the two ends of the sway, set by hand on the frozen scene
  for (const [nombre, z, x, y] of [['vaiven-izq', 0.006, 0.0025, 0.008], ['vaiven-der', -0.006, -0.0025, -0.008]]) {
    await page.evaluate(async ([z, x, y]) => {
      const camion = window.__vivo.escena.getObjectByName('camion')
      camion.rotation.z = z
      camion.rotation.x = x
      camion.position.y = y
      await new Promise((r) => setTimeout(r, 400))
    }, [z, x, y])
    await foto(nombre)
  }
  await page.evaluate(() => { const c = window.__vivo.escena.getObjectByName('camion'); c.rotation.set(0, 0, 0); c.position.y = 0 })
  for (const [nombre, p] of [['medio-antes', 0.49], ['medio-despues', 0.51], ['parada2', 1], ['vuelta', 0]]) {
    await ir(page, p)
    await foto(nombre)
    if (nombre === 'parada2') datos.calls2 = await page.evaluate(() => window.__vivo.calls)
    if (nombre === 'vuelta') datos.vuelta = await page.evaluate(() => window.__vivo.cam.view?.enabled ? window.__vivo.cam.view.offsetY : 0)
  }
  await ctx.close()

  // one redraw of the dial, driving: the canvas draw, and the upload of its texture in the frame that follows
  const vivo = await abrir(SIZES[w], '')
  datos.dibujo = await vivo.page.evaluate(async () => {
    const p = window.__vivo.escena.getObjectByName('pantalla-release'), pintar = p.userData.pintar
    const P = WebGL2RenderingContext.prototype, subidas = [], dibujos = [], lecturas = []
    for (const nombre of ['texSubImage2D', 'generateMipmap']) {
      const o = P[nombre]
      P[nombre] = function (...a) {
        const t = performance.now(), r = o.apply(this, a), lienzo = a.at(-1)
        if (lienzo instanceof HTMLCanvasElement) subidas.push({ ms: performance.now() - t, w: lienzo.width, h: lienzo.height, t })
        return r
      }
    }
    p.userData.pintar = (l) => { const t = performance.now(); pintar(l); dibujos.push(performance.now() - t); lecturas.push({ t, ...l }) }
    await new Promise((r) => setTimeout(r, 30000))
    const orden = (a) => [...a].sort((x, y) => x - y)
    const med = (a) => orden(a)[a.length >> 1], max = (a) => orden(a).at(-1)
    return { n: dibujos.length, pintarMs: [med(dibujos), max(dibujos)], subidaMs: [med(subidas.map((s) => s.ms)), max(subidas.map((s) => s.ms))],
      subidas: [...new Set(subidas.map((s) => `${s.w}x${s.h}`))], minEntre: Math.min(...lecturas.slice(1).map((l, i) => l.t - lecturas[i].t)),
      kmh: [...new Set(lecturas.map((l) => l.kmh))], rpm: [Math.min(...lecturas.map((l) => l.rpm)), Math.max(...lecturas.map((l) => l.rpm))] }
  })
  // away from stop 1 and while the page is between stops, nothing is redrawn
  await ir(vivo.page, 1)
  datos.fuera = await vivo.page.evaluate(async () => {
    const p = window.__vivo.escena.getObjectByName('pantalla-release'), pintar = p.userData.pintar
    let n = 0
    p.userData.pintar = (l) => { n++; pintar(l) }
    await new Promise((r) => setTimeout(r, 5000))
    scrollTo(0, 40)
    await new Promise((r) => setTimeout(r, 5000))
    return n
  })
  await vivo.ctx.close()
  informe.push({ w, ...datos })
  console.log(JSON.stringify(informe.at(-1)))
}

if (video) {
  mkdirSync(join(out, 'cuadros'), { recursive: true })
  const ctx = await browser.newContext(SIZES[390])
  const page = await ctx.newPage()
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForFunction(listo, null, { timeout: 180000 })
  const cdp = await ctx.newCDPSession(page), cuadros = []
  cdp.on('Page.screencastFrame', (f) => {
    const nombre = `cuadros/${String(cuadros.length).padStart(5, '0')}.jpg`
    writeFileSync(join(out, nombre), Buffer.from(f.data, 'base64'))
    cuadros.push({ nombre, t: f.metadata.timestamp })
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 780, maxHeight: 1688 })
  await page.waitForTimeout(12000)
  await cdp.send('Page.stopScreencast')
  await ctx.close()
  writeFileSync(join(out, 'cuadros.txt'), cuadros.slice(0, -1).map((c, i) => `file '${c.nombre}'\nduration ${(cuadros[i + 1].t - c.t).toFixed(4)}`).join('\n'))
  console.log(`video: ${cuadros.length} frames`)
}
await browser.close()
writeFileSync(join(out, 'informe.json'), JSON.stringify({ informe, errores }))
console.log(JSON.stringify({ errores }))
