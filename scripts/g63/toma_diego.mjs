#!/usr/bin/env node
// Stop 1 (the rail's own camera) and two close-ups of Diego's lap, at 1440 and 390 (phone: coarse pointer, DPR 3), frozen (?f=0), HUD hidden.
// The rail rewrites the camera every frame, so the close-ups pin it: cam.position.copy and mira.copy are turned into no-ops, then the
// camera is set by hand (Blender axes, Z up, the truck faces +Y). Writes <out>/<tag>-<w>-<vista>.png and prints draw calls and page errors.
//   Windows GPU: PW=E:\tmp\pw-vivo\node_modules\playwright-core CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe" WSLENV=PW:CHROME \
//     node.exe scripts/g63/toma_diego.mjs <url> <out_dir (Windows)> <tag>
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW)
const [url, out, tag] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const SIZES = { 390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 1440: { viewport: { width: 1440, height: 900 } } }
// [camera, look-at] in metres from Diego's Hips, in the car's axes (+x right, +y forward toward his knees, +z up); null = the rail's stop 1.
// lado: between him and his door, level with the hands; centro: from the middle of the rear bench, above his left arm
const VISTAS = {
  parada1: null,
  diego_lado: [[0.5, -0.4, 0.5], [0.0, 0.08, 0.04]],
  diego_centro: [[-0.42, -0.45, 0.6], [0.0, 0.08, 0.05]],
}
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--ignore-gpu-blocklist'] })
const res = { calls: {}, errores: [] }
for (const w of (process.env.ANCHOS ?? '1440,390').split(',').map(Number)) {
  const ctx = await browser.newContext(SIZES[w])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => res.errores.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') res.errores.push(m.text()) })
  await page.goto(`${url}?f=0&sinpantalla`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__vivo?.cargado, null, { timeout: 120000 })
  await page.waitForTimeout(1500)
  await page.locator('nav, h1, #creditos, header, .apertura').evaluateAll((els) => els.forEach((e) => (e.style.visibility = 'hidden')))
  for (const [nombre, v] of Object.entries(VISTAS)) {
    if (v) await page.evaluate(([p, m]) => {
      const t = window.__vivo, rig = t.escena.getObjectByName('diego_v5_rig')
      t.escena.updateMatrixWorld(true)
      let H = null
      rig.traverse((o) => { if (o.isBone && /^mixamorigHips(_\d+)?$/.test(o.name)) H = o.getWorldPosition(new o.position.constructor()) })
      t.cam.position.copy = function () { return this }
      t.mira.copy = function () { return this }
      t.cam.position.set(H.x + p[0], H.y + p[2], H.z - p[1]); t.mira.set(H.x + m[0], H.y + m[2], H.z - m[1])
    }, v)
    await page.waitForTimeout(600)
    res.calls[`${w}-${nombre}`] = await page.evaluate(() => window.__vivo.calls)
    await page.screenshot({ path: `${out}/${tag}-${w}-${nombre}.png` })
  }
  await ctx.close()
}
await browser.close()
console.log(JSON.stringify(res))
