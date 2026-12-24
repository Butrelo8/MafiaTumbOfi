#!/usr/bin/env node
// No stop 1 copy may touch the header's name or buttons, at any scroll position, going down or coming back up. The 3D chunk is
// blocked: the copy is HTML, so this needs no GPU. Run against a served build.
// node scripts/probar-stop1-header.mjs <origin>
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import assert from 'node:assert/strict'

const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const [origin] = process.argv.slice(2)
if (!origin) throw new Error('usage: node scripts/probar-stop1-header.mjs <origin>')
const POSICIONES = [0, 10, 20, 30, 40, 50, 60, 80, 120]

/** Scrolls there and reads every frame for 300 ms (the copy's fade lasts 180 ms): what is painted of the stop 1 copy over the header. */
const medir = (page, y) => page.evaluate(async (y) => {
  scrollTo(0, y)
  const choques = new Map()
  const opacidad = (e) => { let o = 1; for (; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o }
  const pintado = (e) => {
    let { left, top, right, bottom } = e.getBoundingClientRect()
    for (let p = e; p; p = p.parentElement) {
      const corte = /^inset\(([\d.]+)px/.exec(p.style.clipPath)
      if (corte) top = Math.max(top, p.getBoundingClientRect().top + Number(corte[1]))
    }
    return { left, top, right, bottom }
  }
  const cabecera = [...document.querySelectorAll('h1, #acciones > *')]
  const copia = [...document.querySelectorAll('#cabina h2, #cabina .salto, #cabina .cuerpo, #cabina .encabezado-parada')]
    .filter((e) => !e.matches('.encabezado-parada') || getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)')
  const inicio = performance.now()
  do {
    await new Promise((r) => requestAnimationFrame(r))
    for (const e of copia) {
      if (opacidad(e) < 0.01) continue
      const a = pintado(e)
      for (const c of cabecera) {
        const b = c.getBoundingClientRect()
        const ancho = Math.min(a.right, b.right) - Math.max(a.left, b.left), alto = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        if (ancho > 0.5 && alto > 0.5) choques.set(`${e.className || e.tagName} over ${c.textContent.trim()}`, Math.round(alto))
      }
    }
  } while (performance.now() - inicio < 300)
  return [...choques].map(([que, px]) => `${que} (${px}px)`)
}, y)

const browser = await chromium.launch()
const fuera = []
try {
  // the last one reads with reduced motion: nothing holds or fades there, the copy just scrolls
  for (const [width, height, reducedMotion = 'no-preference'] of [[390, 664], [390, 844], [375, 667], [1440, 900], [390, 664, 'reduce']]) {
    const movil = width < 601
    const context = await browser.newContext({ viewport: { width, height }, isMobile: movil, hasTouch: movil, reducedMotion })
    const page = await context.newPage()
    await page.route('**/vivoSecciones*.js', (route) => route.abort())
    await page.goto(`${origin.replace(/\/$/, '')}/escena/`, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    const reposo = () => page.evaluate(() => {
      const caja = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round) }
      let o = 1
      for (let e = document.querySelector('#cabina .cuerpo'); e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity)
      return { h2: caja('#cabina h2'), salto: caja('#cabina .salto'), cuerpo: caja('#cabina .cuerpo'), opacidad: o, sinWebgl: document.documentElement.classList.contains('sin-webgl') }
    })
    const antes = await reposo()
    console.log(`${width}x${height} ${reducedMotion} still view ${JSON.stringify(antes)}`)
    assert.equal(antes.sinWebgl, false, 'the page fell back to stills: this is not the layout the check is about')
    assert.equal(antes.opacidad, 1, `${width}x${height}: the stop 1 copy is not visible at rest`)

    const barrido = Array.from({ length: Math.floor(height / 20) + 1 }, (_, i) => i * 20)
    const pasadas = [
      ['down', POSICIONES], ['up', [...POSICIONES].reverse()],
      ['back from stop 2', [height, ...[...POSICIONES].reverse()]],
      ['sweep down', barrido], ['sweep up', [...barrido].reverse()],
      ['fling', [0, Math.round(height * 0.6), 0]],
    ]
    let medidas = 0
    const contar = async (nombre, y) => {
      const c = await medir(page, y)
      medidas++
      if (c.length) fuera.push(`${width}x${height} ${reducedMotion} ${nombre} y=${y}: ${c.join(', ')}`)
    }
    for (const [nombre, posiciones] of pasadas) for (const y of posiciones) await contar(nombre, y)
    // a section holding the keyboard focus does not fade: it must still stay out of the header
    await medir(page, 0)
    await page.locator('#p-cabina').focus()
    for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement.closest('#cabina .cuerpo'))); i++) await page.keyboard.press('Shift+Tab')
    assert.ok(await page.evaluate(() => document.activeElement.matches('#cabina .cuerpo a:focus-visible')), 'no keyboard focus on a stop 1 link')
    for (const y of barrido) await contar('with keyboard focus', y)
    await page.evaluate(() => document.activeElement.blur())
    await medir(page, 0)
    assert.deepEqual(await reposo(), antes, `${width}x${height}: the still view changed after scrolling`)
    console.log(`${width}x${height} ${reducedMotion}: ${medidas} positions read`)
    await context.close()
  }
  console.log(`${fuera.length} positions with an overlap`)
  assert.equal(fuera.length, 0, `stop 1 copy over the header:\n${fuera.join('\n')}`)
  console.log('stop 1 header: ALL PASS')
} finally {
  await browser.close()
}
