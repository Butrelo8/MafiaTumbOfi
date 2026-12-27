#!/usr/bin/env node
// Stills of the live scene with variant cast files swapped in by URL: stop 1 (with the full cast loaded, and with it blocked: the
// opening's own bodies, to compare), stop 2, and close-ups of Héctor's sleeve and lip and of every rider's eyes. The close-ups aim at
// the same screen points in every variant (those of the first), so the framing matches.
//   bun run build && node scripts/servir-dist.mjs dist 4611      (another shell)
//   node scripts/vivo-detalle-tomas.mjs http://127.0.0.1:4611 <config.json> <out_dir on a Windows drive>
// Config: [{ "tag": "hoy", "dir": "<folder with replacement reparto*.glb / parada-brazos.glb / *.bin>" }, { "tag": "B" }]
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
  for (const t of tomas) if (t.dir) t.dir = win(t.dir)
  writeFileSync(join(out, 'tomas.json'), JSON.stringify(tomas))
  execFileSync('node.exe', [win(fileURLToPath(import.meta.url)), url, win(join(out, 'tomas.json')), win(out)], { stdio: 'inherit' })
  process.exit(0)
}

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW ?? 'E:\\tmp\\pw-vivo\\node_modules\\playwright-core')
const SIZES = { 390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 1440: { viewport: { width: 1440, height: 900 } } }
const MANGA = { 390: { x: 240, y: 470, width: 150, height: 250 }, 1440: { x: 980, y: 330, width: 460, height: 520 } }
// bind-space points (metres, reparto.glb): the vertex nearest each is followed through the pose
const ANCLAS = { piercing: ['hector_v5', [2.085, 1.52, -1.2]], ojoA: ['manager_v5', [1.413, 1.617, -1.2]], ojoB: ['manager_v5', [1.249, 1.617, -1.2]] }
const primeros = {}

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', args: ['--ignore-gpu-blocklist'] })
const informe = []

async function abrir(toma, w, sinReparto) {
  const ctx = await browser.newContext(SIZES[w])
  const page = await ctx.newPage()
  const errores = [], servidos = new Set()
  page.on('pageerror', (e) => errores.push(e.message))
  page.on('console', (m) => { if (!sinReparto && (m.type() === 'error' || /caras/.test(m.text()))) errores.push(m.text()) })
  if (toma.dir) await page.route(/\/vivo\/[^/?]+\.(glb|bin)$/, (route) => {
    const f = join(toma.dir, basename(new URL(route.request().url()).pathname))
    if (!existsSync(f)) return route.continue()
    servidos.add(basename(f))
    return route.fulfill({ path: f })
  })
  if (sinReparto) await page.route(/\/vivo\/reparto[^/?]*\.glb/, (route) => route.abort())
  await page.goto(`${url}/escena/?f`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction((sin) => window.__vivo && (sin || window.__vivo.cargado) && getComputedStyle(document.querySelector('#lienzo')).opacity === '1', sinReparto, { timeout: 180000 })
  await page.waitForTimeout(sinReparto ? 9000 : 4000)
  return { ctx, page, errores, servidos }
}

for (const toma of JSON.parse(readFileSync(config))) for (const w of [390, 1440]) {
  const base = join(out, `${toma.tag}-${w}`)
  const solo = await abrir(toma, w, true)
  await solo.page.screenshot({ path: `${base}-s1-apertura.png` })
  await solo.ctx.close()

  const { ctx, page, errores, servidos } = await abrir(toma, w, false)
  await page.screenshot({ path: `${base}-s1.png` })
  await page.screenshot({ path: `${base}-manga.png`, clip: MANGA[w] })
  await page.evaluate(() => { location.hash = 'banda' })
  await page.waitForFunction(() => Math.abs(window.__vivo.estado().progreso - 1) < 0.001, null, { timeout: 120000 })
  await page.waitForTimeout(3000)
  await page.screenshot({ path: `${base}-s2.png` })
  primeros[w] ??= await page.evaluate((anclas) => {
    const v = window.__vivo, V = v.cam.position.constructor
    v.escena.updateMatrixWorld(true)
    const puntos = Object.fromEntries(Object.entries(anclas).map(([k, [nombre, p]]) => {
      const malla = v.escena.getObjectByName(nombre), pos = malla.geometry.attributes.position
      // nearest in x and y, the frontmost of those (the figure faces -z)
      let mejor = 0, d = Infinity
      for (let i = 0; i < pos.count; i++) {
        const c = Math.hypot(pos.getX(i) - p[0], pos.getY(i) - p[1])
        if (c < 0.02 && pos.getZ(i) < -0.6) { const nota = c + (pos.getZ(i) - p[2]) * 0.5; if (nota < d) { d = nota; mejor = i } }
      }
      const q = malla.getVertexPosition(mejor, new V()).applyMatrix4(malla.matrixWorld).project(v.cam)
      return [k, [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]]
    }))
    for (const q of ['alejandro', 'diego', 'hector']) {
      let hueso = null
      v.escena.getObjectByName(`${q}_v5`).skeleton.bones.forEach((h) => { if (/Head(_\d+)?$/.test(h.name)) hueso = h })
      const p = hueso.getWorldPosition(new V()); p.y += 0.13
      const c = p.project(v.cam)
      puntos[q] = [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight]
    }
    return puntos
  }, ANCLAS)
  const P = primeros[w]
  const zoom = async (nombre, c, anchoPx) => {
    await page.evaluate(([x, y, a]) => {
      const cam = window.__vivo.cam
      window.__base ??= cam.updateProjectionMatrix
      const cx = (x / innerWidth) * 2 - 1, cy = 1 - (y / innerHeight) * 2, s = innerWidth / a
      cam.updateProjectionMatrix = function () {
        window.__base.call(this)
        const e = this.projectionMatrix.elements
        e[0] *= s; e[5] *= s; e[8] = s * (e[8] + cx); e[9] = s * (e[9] + cy)
        this.projectionMatrixInverse.copy(this.projectionMatrix).invert()
      }
      cam.updateProjectionMatrix()
      if (!document.querySelector('#solo')) { const st = document.createElement('style'); st.id = 'solo'; st.textContent = 'body *{visibility:hidden!important}#lienzo,#lienzo *{visibility:visible!important}'; document.head.append(st) }
    }, [...c, anchoPx])
    await page.waitForTimeout(1500)
    const v = SIZES[w].viewport, alto = Math.min(v.height, Math.round(v.width * 0.72))
    await page.screenshot({ path: `${base}-${nombre}.png`, clip: { x: 0, y: (v.height - alto) / 2, width: v.width, height: alto } })
  }
  const sep = Math.hypot(P.ojoA[0] - P.ojoB[0], P.ojoA[1] - P.ojoB[1])
  await zoom('ojos', [(P.ojoA[0] + P.ojoB[0]) / 2, (P.ojoA[1] + P.ojoB[1]) / 2], sep * 2.3)
  await zoom('piercing', P.piercing, sep * 1.3)
  for (const q of ['alejandro', 'diego', 'hector']) await zoom(`ojos-${q}`, P[q], sep * 3)
  const medida = await page.evaluate(() => ({ calls: window.__vivo.calls, tris: window.__vivo.tris }))
  informe.push({ tag: toma.tag, w, ...medida, servidos: [...servidos], errores })
  console.log(JSON.stringify(informe.at(-1)))
  await ctx.close()
}
await browser.close()
writeFileSync(join(out, 'informe.json'), JSON.stringify(informe))
