#!/usr/bin/env node
// Stills of the live scene with variant cast files swapped in by URL, nothing wired into the page: stop 1 and stop 2, 100 % crops of
// Héctor's sleeve, his piercing and the manager's eyes, and the same crops with the camera 2 device px (the sleeve also half a px) aside.
//   bun run build && node scripts/servir-dist.mjs dist 4591      (another shell)
//   node scripts/vivo-detalle-tomas.mjs http://127.0.0.1:4591 <config.json> <out_dir on a Windows drive>
// Config: [{ "tag": "hoy" }, { "tag": "A", "dir": "<folder with replacement reparto*.glb / *.bin>", "extras": "scripts/vivo-detalle-extras.js" }]
// Under WSL it re-runs itself in Windows node for the GPU (playwright-core from E:\tmp\pw-vivo).
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { basename, join, resolve } from 'node:path'

const [url, config, out] = process.argv.slice(2)

if (process.platform !== 'win32') {
  const win = (p) => execFileSync('wslpath', ['-w', resolve(p)]).toString().trim()
  mkdirSync(out, { recursive: true })
  const tomas = JSON.parse(readFileSync(config))
  for (const t of tomas) for (const k of ['dir', 'extras']) if (t[k]) t[k] = win(t[k])
  writeFileSync(join(out, 'tomas.json'), JSON.stringify(tomas))
  execFileSync('node.exe', [win(fileURLToPath(import.meta.url)), url, win(join(out, 'tomas.json')), win(out)], { stdio: 'inherit' })
  process.exit(0)
}

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW ?? 'E:\\tmp\\pw-vivo\\node_modules\\playwright-core')
const SIZES = { 390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 1440: { viewport: { width: 1440, height: 900 } } }
const MANGA = { 390: { x: 240, y: 470, width: 150, height: 250 }, 1440: { x: 980, y: 330, width: 460, height: 520 } }
// bind-space points (metres, reparto.glb): the vertex nearest each is followed through the pose
const ANCLAS = { piercing: ['hector_v5', [2.069, 1.518, -1.2]], ojoA: ['manager_v5', [1.413, 1.617, -1.2]], ojoB: ['manager_v5', [1.249, 1.617, -1.2]] }

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', args: ['--ignore-gpu-blocklist'] })
const informe = []
for (const toma of JSON.parse(readFileSync(config))) for (const w of [390, 1440]) {
  const ctx = await browser.newContext(SIZES[w])
  const page = await ctx.newPage()
  const errores = [], servidos = new Set()
  page.on('pageerror', (e) => errores.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' || /caras/.test(m.text())) errores.push(m.text()) })
  if (toma.dir) await page.route(/\/vivo\/[^/?]+\.(glb|bin)$/, (route) => {
    const f = join(toma.dir, basename(new URL(route.request().url()).pathname))
    if (!existsSync(f)) return route.continue()
    servidos.add(basename(f))
    return route.fulfill({ path: f })
  })
  await page.goto(`${url}/escena/?f`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__vivo?.cargado && getComputedStyle(document.querySelector('#lienzo')).opacity === '1', null, { timeout: 180000 })
  const base = join(out, `${toma.tag}-${w}`)
  // aside and down by `px` device px: 2 shows the move itself (a whole-pixel move redraws the same pixels), half a pixel is what
  // makes a fine pattern shimmer when the truck sways
  const correr = async (px = 2) => {
    await page.evaluate((px) => {
      const cam = window.__vivo.cam, proyectar = cam.updateProjectionMatrix
      window.__sinCorrer ??= proyectar
      cam.updateProjectionMatrix = function () {
        proyectar.call(this)
        this.projectionMatrix.elements[8] += (2 * px) / (innerWidth * devicePixelRatio)
        this.projectionMatrix.elements[9] += (2 * px) / (innerHeight * devicePixelRatio)
        this.projectionMatrixInverse.copy(this.projectionMatrix).invert()
      }
      cam.updateProjectionMatrix()
    }, px)
    await page.waitForTimeout(600)
  }
  const volver = () => page.evaluate(() => { const c = window.__vivo.cam; c.updateProjectionMatrix = window.__sinCorrer; c.updateProjectionMatrix() })

  if (toma.extras) { // what files cannot carry: vivo-detalle-extras.js over the repair data in toma.dir
    const parches = {}
    for (const q of ['hector', 'manager']) { const b = readFileSync(join(toma.dir, `${q}-parche.bin`)); parches[`${q}_v5`] = Array.from(new Float32Array(b.buffer, b.byteOffset, b.length / 4)) }
    const b = readFileSync(join(toma.dir, 'hector-botones.bin'))
    const botones = Array.from(new Float32Array(b.buffer, b.byteOffset, b.length / 4))
    await page.evaluate((d) => { window.__detalle = d }, { parches, botones, anillo: JSON.parse(readFileSync(join(toma.dir, 'anillo.json'))) })
    await page.addScriptTag({ path: toma.extras })
    console.log(JSON.stringify(await page.evaluate(() => window.__detalleHecho ?? null)))
  }
  await page.waitForTimeout(3000)
  await page.screenshot({ path: `${base}-s1.png` })
  await page.screenshot({ path: `${base}-manga.png`, clip: MANGA[w] })
  await correr()
  await page.screenshot({ path: `${base}-manga-2px.png`, clip: MANGA[w] })
  await volver()
  await correr(0.5)
  await page.screenshot({ path: `${base}-manga-medio.png`, clip: MANGA[w] })
  await volver()

  await page.evaluate(() => { location.hash = 'banda' })
  await page.waitForFunction(() => Math.abs(window.__vivo.estado().progreso - 1) < 0.001, null, { timeout: 120000 })
  await page.waitForTimeout(3000)
  await page.screenshot({ path: `${base}-s2.png` })
  const puntos = await page.evaluate((anclas) => {
    const v = window.__vivo
    v.escena.updateMatrixWorld(true)
    return Object.fromEntries(Object.entries(anclas).map(([k, [nombre, p]]) => {
      const malla = v.escena.getObjectByName(nombre), pos = malla.geometry.attributes.position, V = v.cam.position.constructor
      // nearest in x and y, the frontmost of those (the figure faces -z)
      let mejor = -1, d = Infinity
      for (let i = 0; i < pos.count; i++) {
        const c = Math.hypot(pos.getX(i) - p[0], pos.getY(i) - p[1])
        if (c < 0.02 && pos.getZ(i) < -0.6) { const nota = c + (pos.getZ(i) - p[2]) * 0.5; if (nota < d) { d = nota; mejor = i } }
      }
      if (mejor < 0) return [k, null]
      const q = malla.getVertexPosition(mejor, new V()).applyMatrix4(malla.matrixWorld).project(v.cam)
      return [k, [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]]
    }))
  }, ANCLAS)
  const caja = (cx, cy, r, ry = r) => ({ x: Math.max(0, cx - r), y: Math.max(0, cy - ry), width: 2 * r, height: 2 * ry })
  const recortes = {}
  if (puntos.ojoA && puntos.ojoB) {
    const [a, b] = [puntos.ojoA, puntos.ojoB], sep = Math.hypot(a[0] - b[0], a[1] - b[1])
    recortes.ojos = caja((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, sep, sep * 0.62)
  }
  if (puntos.piercing) recortes.piercing = caja(...puntos.piercing, w === 390 ? 22 : 36)
  for (const [k, clip] of Object.entries(recortes)) await page.screenshot({ path: `${base}-${k}.png`, clip })
  await correr()
  for (const [k, clip] of Object.entries(recortes)) await page.screenshot({ path: `${base}-${k}-2px.png`, clip })
  informe.push({ tag: toma.tag, w, puntos, servidos: [...servidos], errores })
  console.log(JSON.stringify(informe.at(-1)))
  await ctx.close()
}
await browser.close()
writeFileSync(join(out, 'informe.json'), JSON.stringify(informe))
