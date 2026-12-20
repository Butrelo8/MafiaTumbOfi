#!/usr/bin/env node
// Stop shots for the baked cabin and exterior (tickets 23, 40; PARADA=2..4 scrolls to that stop, default stop 1), at 390 (phone: coarse pointer, DPR 3) and 1440, frozen (?f=0), HUD hidden. The page's
// opening rail key is ticket 19's stop 1 (cameras.json), so no camera override. Writes <out>/<tag>-<w>.png and prints the draw calls.
//   Windows GPU: PW=E:\tmp\pw-vivo\node_modules\playwright-core CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe" \
//     node.exe scripts/vivo-horno-tomas.mjs <url> <out_dir (Windows)> <tag> [query=]
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW)
const [url, out, tag, extra = ''] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const SIZES = { 390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 1440: { viewport: { width: 1440, height: 900 } } }
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--ignore-gpu-blocklist'] })
for (const w of (process.env.ANCHOS ?? '1440,390').split(',').map(Number)) {
  const ctx = await browser.newContext(SIZES[w])
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()) })
  await page.goto(`${url}?f=0&sinpantalla${extra}`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__vivo?.cargado, null, { timeout: 120000 })
  await page.waitForTimeout(1500)
  const parada = Number(process.env.PARADA ?? 1) - 1
  if (parada > 0) { // scroll the rail to the stop and wait until it rests there with its streamed cut attached
    await page.evaluate((p) => {
      const s = document.querySelectorAll('main section')
      window.scrollTo(0, s[p].offsetTop)
    }, parada)
    await page.waitForFunction((p) => { const s = window.__vivo.estado(); return Math.abs(s.progreso - p) < 0.001 && s.listo.exterior === 'listo' && s.listo.camino !== 'curso' && s.listo.reparto !== 'curso' }, parada, { timeout: 180000 })
    await page.waitForTimeout(1500)
  }
  await page.locator('nav, h1, #creditos, header, .apertura, section').evaluateAll((els) => els.forEach((e) => (e.style.visibility = 'hidden')))
  await page.waitForTimeout(400)
  const calls = await page.evaluate(() => window.__vivo.calls)
  await page.screenshot({ path: `${out}/${tag}-${w}.png` })
  console.log(JSON.stringify({ w, calls, errores }))
  await ctx.close()
}
await browser.close()
