#!/usr/bin/env node
// Compare two built previews: node scripts/medir-frame-pacing.mjs <main URL> <branch URL> <output dir>
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const [before, after, out] = process.argv.slice(2)
if (!before || !after || !out) throw new Error('usage: node scripts/medir-frame-pacing.mjs <main URL> <branch URL> <output dir>')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const result = existsSync(`${out}/measurements.json`) ? JSON.parse(readFileSync(`${out}/measurements.json`, 'utf8')) : {}
const ids = ['cabina', 'caja', 'gira', 'placa']
const save = () => writeFileSync(`${out}/measurements.json`, JSON.stringify(result, null, 2))
const wait = { timeout: 240000, polling: 250 }
async function pageFor(url, width, hash = '', fixed = false) {
  const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${url}${fixed ? '?f=0' : ''}${hash}`, { waitUntil: 'domcontentloaded' })
  return { context, page, errors }
}
async function settle(page, stop, all = true) {
  await page.waitForFunction(({ i, all }) => {
    const s = window.__vivo?.estado()
    return s && s.actual === i && s.reposo && Math.abs(s.progreso - i) < 0.01 && window.__vivo.cargado && (!all || Object.values(s.listo).every((v) => v === 'listo'))
  }, { i: stop, all }, wait)
  // Read counters only after the renderer has presented the settled state, even at slow software-GL rates.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}
async function scroll(page, stop) {
  await page.evaluate((i) => scrollTo(0, document.querySelectorAll('main section')[i].offsetTop), stop)
  await settle(page, stop)
}
const count = (page) => page.evaluate(() => ({ calls: window.__vivo.calls, triangles: window.__vivo.tris, state: window.__vivo.estado() }))
try {
  for (const [label, url] of [['main', before], ['after', after]]) for (const width of [390, 1440]) {
    if (process.env.ONLY_LABEL && process.env.ONLY_LABEL !== label) continue
    if (process.env.ONLY_WIDTH && Number(process.env.ONLY_WIDTH) !== width) continue
    const key = `${label}-${width}`, rows = result[key] ??= { cold: [], immediate: [], reverse: [], driving: [], errors: [] }
    for (let i = 0; i < (process.env.STILLS_ONLY ? 0 : 4); i++) {
      if (rows.cold[i]) continue
      const { context, page, errors } = await pageFor(url, width, `#${ids[i]}`)
      try {
        await settle(page, i, false)
        rows.cold[i] = await count(page)
        rows.errors.push(...errors)
      } finally { await context.close() }
      console.log(key, 'cold', i, rows.cold[i].calls, rows.cold[i].triangles)
      save()
    }
    if (!process.env.STILLS_ONLY && !rows.driving[3]) {
      const { context, page, errors } = await pageFor(url, width)
      try {
      // Scroll before the first rendered frame, while resources are still loading.
      await page.evaluate(() => scrollTo(0, document.querySelectorAll('main section')[1].offsetTop))
      await page.waitForFunction(() => window.__vivo?.ttff > 0, null, wait)
      rows.immediate[0] = await count(page)
      await settle(page, 1); rows.immediate[1] = await count(page)
      for (const i of [2, 3]) { await scroll(page, i); rows.immediate[i] = await count(page) }
      for (const i of [3, 2, 1, 0]) { await scroll(page, i); rows.reverse[i] = await count(page) }
      for (const i of [0, 1, 2, 3]) { await scroll(page, i); await page.waitForTimeout(2000); rows.driving[i] = await count(page) }
      rows.errors.push(...errors)
      } finally { await context.close() }
      save()
      console.log(key, 'scroll cases complete')
    }
    if (!process.env.MEASURE_ONLY && ids.some((_, i) => !existsSync(`${out}/${key}-stop${i + 1}.png`))) {
      const still = await pageFor(url, width, '', true)
      try {
      await still.page.waitForFunction(() => window.__vivo?.ttff > 0, null, wait)
      await scroll(still.page, 2)
      for (let i = 0; i < 4; i++) {
        if (existsSync(`${out}/${key}-stop${i + 1}.png`)) continue
        await scroll(still.page, i)
        await still.page.screenshot({ path: `${out}/${key}-stop${i + 1}.png`, timeout: 240000 })
      }
      rows.errors.push(...still.errors)
      } finally { await still.context.close() }
    }
    save()
    console.log(key, 'complete', JSON.stringify(rows.errors))
  }
} finally { await browser.close() }
