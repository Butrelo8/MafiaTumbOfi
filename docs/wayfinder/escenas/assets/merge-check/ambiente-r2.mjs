#!/usr/bin/env node
// Ticket 29 round 2: swap the environment of the live /escena/ page after load and shoot stops 2 and 4 B (same cameras as ambiente.mjs).
//   MAPA=<path served by the base | sc:<path> | room | none> INT=<intensity> node ambiente-r2.mjs <base> <390|1440> <etiqueta> [carpeta]
// Needs a build whose window.__vivo.exp exposes { T (three), renderer, HDRL, RoomEnvironment } (experiment hook, not shipped).
// Saves <carpeta>/<ancho>-29r2-<etiqueta>-parada<2|4b>.png and prints mean luma-free JSON (numbers come from luma.py).
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const [base, ancho = '1440', etiqueta = 'x', carpeta = aqui] = process.argv.slice(2)
const MAPA = process.env.MAPA ?? 'room'
const INT = process.env.INT ? Number(process.env.INT) : null
mkdirSync(carpeta, { recursive: true })
const ctx = ancho === '390'
  ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }
  : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
const camaras = JSON.parse(readFileSync(`${aqui}/../19-stills/cameras.json`, 'utf8')).stills
const sufijo = ancho === '390' ? 'v' : 'h'
const PARADAS = { '2': camaras[`19-stop2-techo-${sufijo}`], '4b': camaras[`19-stop4-trasera-b-${sufijo}`] }
const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const c = await nav.newContext(ctx)
const p = await c.newPage()
const errores = []
p.on('pageerror', (e) => errores.push(String(e).slice(0, 300)))
p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text().slice(0, 300)) })
await p.route('**/wa/**', (r) => r.fulfill({ status: 200, contentType: 'text/plain', body: 'stub' }))
await p.goto(`${base}/escena/?f=0`, { waitUntil: 'commit' })
await p.waitForFunction(() => document.documentElement.dataset.listo === '1', null, { timeout: 900000, polling: 300 })
await p.waitForFunction(() => window.__vivo.cargado && window.__vivo.fases.exterior, null, { timeout: 900000, polling: 300 })
await p.evaluate(async ({ mapa, inte }) => {
  const { T, renderer, HDRL, RoomEnvironment } = window.__vivo.exp
  const sc = window.__vivo.escena
  if (mapa === 'none') sc.environment = null
  else if (mapa.startsWith('sc:')) { // equirect HDR drawn on a back-face sphere and PMREM'd with fromScene (cube 256): robust to narrow maps and bright peaks
    const h = await new Promise((ok, no) => new HDRL().load(mapa.slice(3), ok, undefined, no))
    h.mapping = T.EquirectangularReflectionMapping
    const b = new T.Scene()
    b.add(new T.Mesh(new T.SphereGeometry(10, 64, 32), new T.MeshBasicMaterial({ map: h, side: T.BackSide, toneMapped: false })))
    sc.environment = new T.PMREMGenerator(renderer).fromScene(b, 0, 0.1, 100, { size: 256 }).texture
  } else if (mapa !== 'room') {
    const h = await new Promise((ok, no) => new HDRL().load(mapa, ok, undefined, no))
    const g = new T.PMREMGenerator(renderer)
    sc.environment = g.fromEquirectangular(h).texture
  }
  if (inte !== null) sc.environmentIntensity = inte
}, { mapa: MAPA, inte: INT })
await p.waitForTimeout(2500)
await p.evaluate(() => { document.querySelectorAll('main, nav, h1, #acciones, #creditos, .apertura').forEach((e) => { e.style.visibility = 'hidden' }) })
let n = 0
await p.evaluate(() => { window.__rafs = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf((t) => { window.__rafs++; cb(t) }) })
for (const [nombre, cam] of Object.entries(PARADAS)) {
  await p.evaluate(({ pos: [x, y, z], mira: [a, b, cc], lens, aspect }) => {
    const v = window.__vivo
    v.cam.position.copy = () => v.cam.position.set(x, z, -y)
    v.mira.copy = () => v.mira.set(a, cc, -b)
    const upd = window.__updOrig ?? (window.__updOrig = v.cam.updateProjectionMatrix.bind(v.cam))
    v.cam.updateProjectionMatrix = () => { v.cam.fov = aspect >= 1 ? (2 * Math.atan(18 / lens / aspect) * 180) / Math.PI : (2 * Math.atan(Math.tan(0.75 * Math.atan(18 / lens)) / aspect) * 180) / Math.PI; upd() }
  }, { ...cam, aspect: ctx.viewport.width / ctx.viewport.height })
  const n0 = await p.evaluate(() => window.__rafs)
  await p.waitForFunction((k) => window.__rafs >= k + 5, n0, { timeout: 240000, polling: 200 })
  await p.locator('#lienzo').screenshot({ timeout: 240000, path: `${carpeta}/${ancho}-29r2-${etiqueta}-parada${nombre}.png`, type: 'png' })
}
console.log(JSON.stringify({ ancho, etiqueta, MAPA, INT, errores }))
await nav.close()
