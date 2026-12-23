#!/usr/bin/env node
// Retake the four fallback stills from the settled live scene.
// node scripts/capturar-r3.mjs <scene-url>
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync, statSync } from 'node:fs'

const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const sharp = require('sharp')
const [base] = process.argv.slice(2)
if (!base) throw new Error('usage: node scripts/capturar-r3.mjs <scene-url>')
const output = 'public/prototipo'
mkdirSync(output, { recursive: true })
const views = [
  { width: 390, height: 844, format: 'v', deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { width: 1440, height: 900, format: 'h', deviceScaleFactor: 1 },
]
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  for (const view of views) {
    const context = await browser.newContext({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: view.deviceScaleFactor,
      isMobile: view.isMobile ?? false,
      hasTouch: view.hasTouch ?? false,
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.setDefaultTimeout(600000) // SwiftShader on a busy machine
    await page.goto(`${base.replace(/\/$/, '')}/escena/?f=0`, { waitUntil: 'domcontentloaded' })
    // settled stop 1: the cast, the release screen (it shifts the camera when it arrives) and the desktop bloom
    await page.waitForFunction(() => window.__vivo?.cargado && window.__vivo.escena.getObjectByName('pantalla-release')?.parent
      && (window.__vivo.telefono || window.__vivo.bloom) && getComputedStyle(document.querySelector('#lienzo')).opacity === '1', null, { polling: 100 })
    await page.evaluate(() => document.fonts.ready)
    for (let stop = 0; stop < 4; stop++) {
      if (stop) {
        const top = await page.locator('main section').nth(stop).evaluate((section) => section.offsetTop)
        await page.evaluate((y) => window.scrollTo(0, y), top)
        await page.waitForFunction((index) => {
          const state = window.__vivo?.estado()
          return state && state.actual === index && Math.abs(state.progreso - index) < 0.001
        }, stop, { polling: 100 })
      }
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const dataUrl = await page.locator('#lienzo').evaluate((canvas) => canvas.toDataURL('image/png'))
      const png = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
      const file = `${output}/r3-${stop + 1}-${view.format}.webp`
      const metadata = await sharp(png).metadata()
      await sharp(png).webp({ quality: view.format === 'v' ? 48 : 30, effort: 6 }).toFile(file)
      console.log(`${file} ${metadata.width}x${metadata.height} ${statSync(file).size} B`)
    }
    if (errors.length) throw new Error(`${view.width}: ${errors.join('; ')}`)
    await context.close()
  }
} finally {
  await browser.close()
}
