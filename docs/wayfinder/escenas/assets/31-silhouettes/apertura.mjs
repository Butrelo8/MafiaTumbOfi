#!/usr/bin/env node
// Ticket 31: the first presented frame of /escena/ against the fully streamed one, at the same pose (?f freezes the animation at t=0).
//   node docs/wayfinder/escenas/assets/31-silhouettes/apertura.mjs http://127.0.0.1:4311/escena/ <etiqueta> [390|1440]
// Writes <viewport>-<etiqueta>-{primero,completo}.png next to this file (run diff with apertura-diff.py). Global playwright, SwiftShader, DSF 1.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const [url, etiqueta = 'despues', solo] = process.argv.slice(2)
if (!url) { console.error('uso: apertura.mjs <url> <etiqueta> [390|1440]'); process.exit(2) }
const VISTAS = [
  { nombre: '390', ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } },
  { nombre: '1440', ctx: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } },
].filter((v) => !solo || v.nombre === solo)
const navegador = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
for (const { nombre, ctx } of VISTAS) {
  const contexto = await navegador.newContext(ctx)
  const pagina = await contexto.newPage()
  const errores = []
  pagina.on('console', (m) => { if (m.type() === 'error') errores.push(m.text().slice(0, 200)) })
  pagina.on('response', (r) => { if (r.status() >= 400) errores.push(r.status() + ' ' + r.url()) })
  pagina.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  const espera = (js, max = 900000) => pagina.waitForFunction(js, null, { timeout: max, polling: 200 })
  const foto = (n) => pagina.screenshot({ timeout: 240000, path: `${aqui}/${nombre}-${etiqueta}-${n}.png` })
  // hold the full cast back until the first frame has been photographed (a SwiftShader screenshot can outlast the download)
  let soltar; const retenido = new Promise((r) => (soltar = r))
  await contexto.route(/reparto(-ktx2)?\.glb/, async (ruta) => { await retenido; await ruta.continue() })
  const t0 = Date.now()
  await pagina.goto(url + (url.includes('?') ? '&' : '?') + 'f', { waitUntil: 'commit' })
  await espera(() => document.documentElement.dataset.listo === '1')
  const primero = Date.now() - t0
  const antes = await pagina.evaluate(() => ({ tris: window.__vivo.tris, calls: window.__vivo.calls, reparto: !!window.__vivo.fases.reparto }))
  await pagina.waitForTimeout(2500) // the canvas fades in over ~1 s after the first frame
  await foto('primero')
  if (process.env.SOLO_PRIMERO) { console.log(JSON.stringify({ vista: nombre, primero_ms: primero, antes, errores })); await navegador.close(); process.exit(0) }
  soltar()
  await espera(() => window.__vivo.fases.reparto)
  await pagina.waitForTimeout(1500)
  await foto('completo')
  const despues = await pagina.evaluate(() => ({ tris: window.__vivo.tris, calls: window.__vivo.calls }))
  // the cabin alone at the same pose: the cast mask of each frame is its difference from this one
  await pagina.evaluate(() => window.__vivo.escena.traverse((o) => { if (/_v5_rig$/.test(o.name)) o.visible = false }))
  await pagina.waitForTimeout(1500)
  await foto('sincast')
  console.log(JSON.stringify({ vista: nombre, primero_ms: primero, repartoAl_ms: Date.now() - t0, antes, despues, errores }))
  await contexto.close()
}
await navegador.close()
