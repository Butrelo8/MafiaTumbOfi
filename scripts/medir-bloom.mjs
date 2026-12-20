#!/usr/bin/env node
// Bloom on vs off at 1440 (median frame and render time per stop) + JPG stills at 1440 and 390 (ticket 41).
//   node scripts/medir-bloom.mjs <preview URL of /escena/> <output dir> [frames=40]
// Fixed mode (?f=0) keeps the low-fps probe from turning bloom off mid-measure; ?sinbloom is the measuring switch.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const [url, out, frames = '40'] = process.argv.slice(2)
if (!url || !out) throw new Error('usage: node scripts/medir-bloom.mjs <URL> <output dir> [frames]')
mkdirSync(out, { recursive: true })
const ids = ['cabina', 'caja', 'gira', 'placa'], wait = { timeout: 300000, polling: 250 }
const mediana = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const result = {}
async function settle(page, i) {
  await page.waitForFunction((i) => {
    const s = window.__vivo?.estado()
    return s && s.actual === i && s.reposo && Math.abs(s.progreso - i) < 0.01 && window.__vivo.cargado && Object.values(s.listo).every((v) => v === 'listo')
  }, i, wait)
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
}
try {
  for (const [width, variantes] of [[1440, ['sin', 'con']], [390, ['con']]]) for (const v of variantes) {
    const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage(), errores = []
    page.on('pageerror', (e) => errores.push(e.message))
    await page.goto(`${url}?f=0${v === 'sin' ? '&sinbloom' : ''}`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => window.__vivo?.ttff > 0, null, wait)
    if (width === 1440 && v === 'con') await page.waitForFunction(() => window.__vivo.bloom, null, wait)
    const key = `${width}-${v}`, filas = (result[key] = { paradas: [], errores })
    for (let i = 0; i < 4; i++) {
      await page.evaluate((i) => scrollTo(0, document.querySelectorAll('main section')[i].offsetTop), i)
      await settle(page, i)
      const m = await page.evaluate(async (n) => {
        const w = window.__vivo; w.frameMs.length = w.renderMs.length = 0
        while (w.frameMs.length < n) await new Promise((r) => requestAnimationFrame(r))
        return { frameMs: [...w.frameMs], renderMs: [...w.renderMs], bloom: w.bloom, calls: w.calls, tris: w.tris, dpr: w.dpr }
      }, +frames)
      filas.paradas[i] = { frame: mediana(m.frameMs), render: mediana(m.renderMs), bloom: m.bloom, calls: m.calls, tris: m.tris, dpr: m.dpr }
      await page.screenshot({ path: `${out}/${width}-${v}-parada${i + 1}.jpg`, type: 'jpeg', quality: 72, timeout: 300000 })
      console.log(key, ids[i], JSON.stringify(filas.paradas[i]))
    }
    await ctx.close()
    writeFileSync(`${out}/medidas.json`, JSON.stringify(result, null, 2))
  }
} finally { await browser.close() }
console.log(JSON.stringify(result, null, 1))
