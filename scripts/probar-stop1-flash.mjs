#!/usr/bin/env node
// The armrest in the phone placeholder must match the settled scene within 25%, and the placeholder must sit where the
// scene does (vertical offset of at most 4 px) on short and tall phones and two desktops.
// node scripts/probar-stop1-flash.mjs <origin> [old-poster-webp]
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import assert from 'node:assert/strict'

const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const [origin, oldPoster] = process.argv.slice(2)
if (!origin) throw new Error('usage: node scripts/probar-stop1-flash.mjs <origin> [old-poster-webp]')
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  if (oldPoster) await page.route('**/prototipo/r3-1-v.webp', (route) => route.fulfill({ path: oldPoster, contentType: 'image/webp' }))
  const started = Date.now()
  await page.goto(`${origin.replace(/\/$/, '')}/escena/?f=0`, { waitUntil: 'domcontentloaded', timeout: 55000 })
  await page.locator('#respaldo img').evaluate((img) => img.decode())
  const placeholder = await page.evaluate(() => {
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true })
    canvas.width = innerWidth; canvas.height = innerHeight
    const img = document.querySelector('#respaldo img'), scale = Math.max(innerWidth / img.naturalWidth, innerHeight / img.naturalHeight)
    const width = img.naturalWidth * scale, height = img.naturalHeight * scale
    ctx.fillStyle = getComputedStyle(document.documentElement).backgroundColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.globalAlpha = Number(getComputedStyle(document.querySelector('#respaldo')).opacity)
    ctx.drawImage(img, (innerWidth - width) / 2, (innerHeight - height) / 2, width, height)
    const pixels = ctx.getImageData(180, 550, 70, 70).data
    let sum = 0
    for (let i = 0; i < pixels.length; i += 4) sum += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]
    return sum / (pixels.length / 4)
  })
  await page.waitForFunction(() => window.__vivo?.ttff > 0, null, { timeout: 55000, polling: 50 })
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#lienzo')).opacity === '1', null, { timeout: 55000, polling: 50 })
  const settled = await page.evaluate(() => {
    const canvas = document.querySelector('#lienzo'), ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const sx = canvas.width / innerWidth, sy = canvas.height / innerHeight
    const x = Math.round(180 * sx), y = Math.round(550 * sy), w = Math.round(70 * sx), h = Math.round(70 * sy)
    ctx.canvas.width = canvas.width; ctx.canvas.height = canvas.height; ctx.drawImage(canvas, 0, 0)
    const pixels = ctx.getImageData(x, y, w, h).data
    let sum = 0
    for (let i = 0; i < pixels.length; i += 4) sum += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]
    return sum / (pixels.length / 4)
  })
  const delta = Math.abs(placeholder - settled) / settled
  console.log(JSON.stringify({ placeholder: +placeholder.toFixed(1), settled: +settled.toFixed(1), delta: +delta.toFixed(3), elapsedMs: Date.now() - started }))
  assert.ok(delta <= 0.25, `phone stop 1 armrest brightness differs by ${(delta * 100).toFixed(1)}%`)
  assert.ok(Date.now() - started < 60000, `flash check took ${Date.now() - started} ms`)
  await context.close()

  const sharp = require('sharp')
  const gris = async (page) => (await sharp(await page.screenshot({ timeout: 600000 })).greyscale().raw().toBuffer({ resolveWithObject: true }))
  const MAX = 110
  /** The dy for which the scene at y + dy looks most like the placeholder at y. */
  const desfase = (a, b, ancho, alto) => {
    let mejor = { dy: 0, error: Infinity }
    for (let dy = -MAX; dy <= MAX; dy++) {
      let suma = 0, n = 0
      for (let y = MAX; y < alto - MAX; y += 2) for (let x = 20; x < ancho - 20; x += 3) { suma += Math.abs(a[y * ancho + x] - b[(y + dy) * ancho + x]); n++ }
      if (suma / n < mejor.error) mejor = { dy, error: suma / n }
    }
    return mejor.dy
  }
  const fuera = []
  for (const [width, height] of [[375, 667], [390, 700], [390, 844], [412, 915], [430, 932], [1440, 900], [1440, 700]]) {
    const movil = width < 601
    const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: movil, hasTouch: movil })
    const p = await c.newPage()
    p.setDefaultTimeout(600000)
    await p.goto(`${origin.replace(/\/$/, '')}/escena/?f=0`, { waitUntil: 'domcontentloaded', timeout: 600000 })
    // the release screen moves the opening camera down when it arrives: measure the settled frame
    await p.waitForFunction(() => window.__vivo?.escena.getObjectByName('pantalla-release')?.parent && getComputedStyle(document.querySelector('#lienzo')).opacity === '1', null, { timeout: 600000, polling: 100 })
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await p.addStyleTag({ content: 'h1, #acciones, main, #escenas, #creditos { visibility: hidden !important }' })
    const escena = await gris(p)
    await p.addStyleTag({ content: '#lienzo { visibility: hidden !important }' })
    const respaldo = await gris(p)
    const dy = desfase(respaldo.data, escena.data, escena.info.width, escena.info.height)
    console.log(JSON.stringify({ viewport: `${width}x${height}`, offsetPx: dy }))
    if (Math.abs(dy) > 4) fuera.push(`${width}x${height}: ${dy} px`)
    await c.close()
  }
  assert.deepEqual(fuera, [], 'the placeholder does not sit where the scene does')
} finally {
  await browser.close()
}
