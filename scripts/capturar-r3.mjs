#!/usr/bin/env node
// Retake the eight fallback stills from the settled live scene, in two steps (serve a build with servir-dist.mjs first).
// 1. Windows Chromium with the graphics card writes PNGs, 90 s per picture and one retry:
//    PW='E:\tmp\pw-vivo\node_modules\playwright-core' CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe' WSLENV=PW:CHROME \
//      node.exe scripts/capturar-r3.mjs <origin> <png_dir (Windows)>
// 2. WSL encodes them over public/prototipo/ (the phone picture 1, the page's first image, never heavier than the committed one):
//    node scripts/capturar-r3.mjs --webp <png_dir>
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync, statSync, writeFileSync } from 'node:fs'

const require = createRequire(import.meta.url)
const [base, dir] = process.argv.slice(2)
if (!base || !dir) throw new Error('usage: capturar-r3.mjs <origin> <png_dir> | capturar-r3.mjs --webp <png_dir>')
const LIMITE = 90_000
const views = [
  { width: 390, height: 844, format: 'v', quality: 48, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { width: 1440, height: 900, format: 'h', quality: 30, deviceScaleFactor: 1 },
]

if (base === '--webp') await codificar()
else await capturar()

async function codificar() {
  const sharp = require('sharp')
  for (const view of views) for (let stop = 1; stop <= 4; stop++) {
    const file = `public/prototipo/r3-${stop}-${view.format}.webp`
    const antes = Number(execSync(`git cat-file -s HEAD:${file}`))
    // phone picture 2: at 48 the compression all but erases Héctor's lip ring
    let quality = stop === 2 && view.format === 'v' ? 60 : view.quality
    do await sharp(`${dir}/r3-${stop}-${view.format}.png`).webp({ quality: quality--, effort: 6 }).toFile(file)
    while (stop === 1 && view.format === 'v' && statSync(file).size > antes)
    const { width, height } = await sharp(file).metadata()
    const size = statSync(file).size
    console.log(`${file} ${width}x${height} q${quality + 1} ${antes} -> ${size} B (${((size / antes - 1) * 100).toFixed(1)} %)`)
  }
}

async function capturar() {
  const { chromium } = require(process.env.PW)
  mkdirSync(dir, { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--ignore-gpu-blocklist'] })
  let context, page, pendientes, paso
  const fallos = []

  async function abrir(view) {
    paso = 'open page'
    context = await browser.newContext({
      viewport: { width: view.width, height: view.height },
      deviceScaleFactor: view.deviceScaleFactor,
      isMobile: view.isMobile ?? false,
      hasTouch: view.hasTouch ?? false,
    })
    page = await context.newPage()
    pendientes = new Set()
    page.on('request', (r) => pendientes.add(r))
    page.on('requestfinished', (r) => pendientes.delete(r))
    page.on('requestfailed', (r) => { pendientes.delete(r); fallos.push(`${view.format}: request failed ${r.url()}`) })
    page.on('pageerror', (e) => fallos.push(`${view.format}: ${e.message}`))
    page.on('console', (m) => { if (m.text().startsWith('[vivo]') && m.type() !== 'info') fallos.push(`${view.format}: ${m.text()}`) })
    page.setDefaultTimeout(LIMITE)
    await page.goto(`${base.replace(/\/$/, '')}/escena/?f=0`, { waitUntil: 'domcontentloaded' })
    // settled stop 1: the cast, the release screen (it shifts the camera when it arrives) and the desktop bloom
    paso = 'cast, release screen, bloom'
    await page.waitForFunction(() => window.__vivo?.cargado && window.__vivo.escena.getObjectByName('pantalla-release')?.parent
      && (window.__vivo.telefono || window.__vivo.bloom) && getComputedStyle(document.querySelector('#lienzo')).opacity === '1', null, { polling: 100 })
    await page.evaluate(() => document.fonts.ready)
  }

  async function tomar(view, stop) {
    if (!page) await abrir(view)
    paso = 'travel to the stop'
    const top = await page.locator('main section').nth(stop).evaluate((section) => section.offsetTop)
    await page.evaluate((y) => window.scrollTo(0, y), top)
    await page.waitForFunction((index) => {
      const state = window.__vivo?.estado()
      return state && state.actual === index && Math.abs(state.progreso - index) < 0.001
    }, stop, { polling: 100 })
    // nothing half loaded: no request in flight and no streamed part still on its way, then time to upload and draw it
    paso = 'downloads'
    for (let quieto = 0; quieto < 15; quieto++) {
      await new Promise((r) => setTimeout(r, 100))
      if (pendientes.size || await page.evaluate(() => Object.values(window.__vivo.estado().listo).includes('curso'))) quieto = 0
    }
    paso = 'read the canvas'
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const dataUrl = await page.locator('#lienzo').evaluate((canvas) => canvas.toDataURL('image/png'))
    writeFileSync(`${dir}/r3-${stop + 1}-${view.format}.png`, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'))
  }

  const cerrar = async () => { await context?.close(); context = page = undefined }
  try {
    for (const view of views) {
      for (let stop = 0; stop < 4; stop++) {
        for (let intento = 1; ; intento++) {
          const t0 = Date.now()
          let reloj
          try {
            await Promise.race([tomar(view, stop), new Promise((_, fail) => { reloj = setTimeout(fail, LIMITE, new Error('90 s limit')) })])
            console.log(`r3-${stop + 1}-${view.format} ${((Date.now() - t0) / 1000).toFixed(1)} s`)
            break
          } catch (e) {
            console.log(`r3-${stop + 1}-${view.format} try ${intento} failed at "${paso}": ${e.message.split('\n')[0]}`)
            await cerrar()
            if (intento === 2) throw new Error(`r3-${stop + 1}-${view.format} failed twice, last at "${paso}"`)
          } finally {
            clearTimeout(reloj)
          }
        }
      }
      await cerrar()
    }
  } finally {
    await browser.close()
  }
  if (fallos.length) throw new Error(fallos.join('\n'))
}
