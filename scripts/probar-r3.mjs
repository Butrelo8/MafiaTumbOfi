// Capture the four stops and exercise the cuts forward and back on a built preview.
// node scripts/probar-r3.mjs <url> <output directory>
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const [url, out] = process.argv.slice(2)
if (!url || !out) throw new Error('usage: node scripts/probar-r3.mjs <url> <output directory>')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  for (const width of process.env.R3_WIDTH ? [Number(process.env.R3_WIDTH)] : [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: 1 })
    page.on('pageerror', (error) => console.error(error))
    page.on('console', (message) => { if (message.type() === 'error') console.error(message.text()) })
    await page.goto(`${url}?f=0`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => window.__vivo?.ttff > 0, null, { timeout: 240000 })
    async function go(p) {
      await page.evaluate((p) => {
        const s = document.querySelectorAll('main section'), i = Math.min(Math.floor(p), 2)
        scrollTo(0, Math.round(s[i].offsetTop + (p - i) * (s[i + 1].offsetTop - s[i].offsetTop)))
      }, p)
      await page.waitForFunction((p) => {
        const s = window.__vivo?.estado()
        return s && Math.abs(s.objetivo - p) < 0.01 && Math.abs(s.progreso - s.objetivo) < 0.001
      }, p, { timeout: 240000 })
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
      return page.evaluate(() => window.__vivo.estado())
    }
    const indices = process.env.R3_STOP ? [Number(process.env.R3_STOP) - 1] : [0, 1, 2, 3]
    for (const i of indices) {
      const state = await go(i)
      assert.equal(state.actual, i)
      await page.screenshot({ path: `${out}/${width}-stop${i + 1}.png`, timeout: 240000 })
    }
    for (const p of process.env.R3_STOP ? [] : [2.51, 2.49, 1.51, 1.49, 0.51, 0.49, 0]) {
      const state = await go(p)
      assert.equal(state.actual, Math.round(p))
    }
    console.log(process.env.R3_STOP ? `${width}: stop ${process.env.R3_STOP} captured` : `${width}: stops and reverse cuts passed`)
    await page.close()
  }
} finally { await browser.close() }
