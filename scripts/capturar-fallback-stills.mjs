#!/usr/bin/env node
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

async function capturar() {
  const require = createRequire(import.meta.url)
  const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
  const [base, carpeta = 'tmp/38-fallback-stills/screenshots'] = process.argv.slice(2)
  if (!base) {
    console.error('uso: node scripts/capturar-fallback-stills.mjs <url /escena/> [carpeta]')
    process.exitCode = 2
    return
  }

  const paradas = ['cabina', 'caja', 'gira', 'placa']
  const vistas = [
    { nombre: '390', width: 390, height: 844, formato: 'v' },
    { nombre: '1440', width: 1440, height: 900, formato: 'h' },
  ]
  const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  await mkdir(carpeta, { recursive: true })
  try {
    for (const modo of ['reducido', 'sin-webgl']) for (const vista of vistas) {
      const contexto = await navegador.newContext({
        viewport: { width: vista.width, height: vista.height },
        deviceScaleFactor: 1,
        reducedMotion: modo === 'reducido' ? 'reduce' : 'no-preference',
      })
      const pagina = await contexto.newPage()
      const fallos = []
      pagina.on('pageerror', (e) => fallos.push(e.message))
      const url = new URL(base)
      if (modo === 'sin-webgl') url.searchParams.set('respaldo', '1')
      url.hash = paradas[0]
      await pagina.goto(url.href, { waitUntil: 'domcontentloaded' })
      if (modo === 'sin-webgl') await pagina.locator('html.sin-webgl').waitFor()

      const poster = await pagina.locator('#respaldo img').evaluate((img) => img.currentSrc)
      if (!poster.endsWith(`/prototipo/parada-1-${vista.formato}.webp`)) throw new Error(`${modo}/${vista.nombre}: poster inesperado ${poster}`)
      await pagina.locator('#respaldo img').evaluate((img) => img.decode())
      if (modo === 'sin-webgl') {
        await pagina.evaluate(() => {
          document.documentElement.classList.remove('sin-webgl')
          document.getElementById('lienzo').style.display = 'none'
        })
        const archivo = `${carpeta}/${vista.nombre}-38-poster.png`
        await pagina.screenshot({ path: archivo })
        console.log(`SCREENSHOT ${archivo} ${poster}`)
        await pagina.evaluate(() => {
          document.getElementById('lienzo').style.display = ''
          document.documentElement.classList.add('sin-webgl')
        })
      }

      for (let i = 0; i < paradas.length; i++) {
        const id = paradas[i]
        await pagina.locator(`#${id}`).evaluate((s) => s.scrollIntoView())
        const img = pagina.locator(`#${id} .still img`)
        await img.evaluate(async (el) => {
          if (!el.complete) await new Promise((ok, fail) => { el.onload = ok; el.onerror = fail })
          if (!el.naturalWidth) throw new Error(`still failed to load: ${el.src}`)
          await el.decode()
        })
        const currentSrc = await img.evaluate((el) => el.currentSrc)
        if (!currentSrc.endsWith(`/prototipo/parada-${i + 1}-${vista.formato}.webp`)) {
          throw new Error(`${modo}/${vista.nombre}/${id}: still inesperado ${currentSrc}`)
        }
        const archivo = `${carpeta}/${vista.nombre}-38-${modo}-parada${i + 1}.png`
        await pagina.screenshot({ path: archivo })
        console.log(`SCREENSHOT ${archivo} ${currentSrc}`)
      }
      if (fallos.length) throw new Error(`${modo}/${vista.nombre}: ${fallos.join('; ')}`)
      await contexto.close()
    }
  } finally {
    await navegador.close()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await capturar()
