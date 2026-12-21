#!/usr/bin/env node
// Ticket 40: compare the phone caliper and desktop tail-lamp crops with the exterior bake on/off.
// node medir-colores.mjs http://127.0.0.1:<port>/escena/ [output-dir]
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const [url, output = 'docs/wayfinder/escenas/assets/40-bake/crops'] = process.argv.slice(2)
if (!url) throw new Error('usage: node medir-colores.mjs <url> [output-dir]')
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const resultado = []

for (const [view, width, stop, clip, cutoff, ratio] of [
  ['caliper', 390, 1, { x: 234, y: 627, width: 36, height: 56 }, 18, 1.25],
  ['lamp', 1440, 3, { x: 445, y: 457, width: 118, height: 73 }, 24, 1.45],
]) for (const bake of [false, true]) {
  console.log(`starting ${view} at ${width}px, bake ${bake ? 'on' : 'off'}`)
  const context = await browser.newContext({
    viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: 1,
    ...(width === 390 ? { isMobile: true, hasTouch: true } : {}),
  })
  const page = await context.newPage()
  page.setDefaultTimeout(240000)
  if (!bake) await page.route('**/vivo/exterior-*.bin', (route) => route.fulfill({ status: 404, body: 'bake disabled for comparison' }))
  await page.goto(`${url}?f=0&sinpantalla`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__vivo?.ttff > 0, null, { timeout: 240000, polling: 100 })
  console.log(`${view} bake ${bake ? 'on' : 'off'}: first frame`)
  await page.evaluate((i) => { const section = document.querySelectorAll('main section')[i]; window.scrollTo(0, section.offsetTop) }, stop)
  await page.waitForFunction((i) => {
    const state = window.__vivo?.estado()
    return state && state.actual === i && state.reposo && state.listo.exterior === 'listo' && state.listo.reparto === 'listo'
  }, stop, { timeout: 240000, polling: 100 })
  console.log(`${view} bake ${bake ? 'on' : 'off'}: settled at stop ${stop + 1}`)
  await page.locator('nav, h1, #creditos, header, .apertura, section').evaluateAll((nodes) => nodes.forEach((node) => { node.style.visibility = 'hidden' }))
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  console.log(`${view} bake ${bake ? 'on' : 'off'}: capturing crop`)
  const png = await page.screenshot({ clip })
  console.log(`${view} bake ${bake ? 'on' : 'off'}: crop captured`)
  const metrics = await page.evaluate(async ([base64, cutoff, ratio]) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob())
    const canvas = new OffscreenCanvas(image.width, image.height), context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    const pixels = context.getImageData(0, 0, image.width, image.height).data
    const hues = [], lumas = []
    for (let i = 0; i < pixels.length; i += 4) {
      const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]]
      if (r <= cutoff || r <= g * ratio || r <= b * ratio) continue
      const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = Math.max(1, max - min)
      const hue = max === r ? ((g - b) / delta % 6 + 6) % 6 * 60 : max === g ? ((b - r) / delta + 2) * 60 : ((r - g) / delta + 4) * 60
      hues.push(hue)
      lumas.push(0.2126 * r + 0.7152 * g + 0.0722 * b)
    }
    const median = (values) => { values.sort((a, b) => a - b); return values[Math.floor(values.length / 2)] }
    return { redPixels: hues.length, hue: +median(hues).toFixed(1), luma: +median(lumas).toFixed(1) }
  }, [png.toString('base64'), cutoff, ratio])
  assert.ok(metrics.redPixels > 0, `${view} ${bake ? 'bake' : 'no bake'} crop contains red pixels`)
  const file = resolve(output, `${view}-${bake ? 'bake' : 'no-bake'}.png`)
  writeFileSync(file, png)
  resultado.push({ view, bake, ...metrics, file })
  await context.close()
}

await browser.close()
console.log(JSON.stringify(resultado, null, 2))
