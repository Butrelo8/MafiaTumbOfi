#!/usr/bin/env node
// The copy against the header. No stop's copy may touch the header's name or buttons at any scroll position, going down or coming
// back up, and each stop's copy rests where it did after any scrolling; a single jump leaves no panel cut from where it was. On
// phones the Redes panel also sits right under the header. The 3D chunk is blocked: the copy is HTML, so this needs no GPU. Run against a served build.
// node scripts/probar-stop1-header.mjs <origin>
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import assert from 'node:assert/strict'

const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const [origin] = process.argv.slice(2)
if (!origin) throw new Error('usage: node scripts/probar-stop1-header.mjs <origin>')
const PARADAS = ['cabina', 'banda', 'caja', 'gira']
const CERCA = [0, 10, 20, 30, 40, 50, 60, 80, 120]

/** Scrolls there and reads every frame for 220 ms (the copy's fade lasts 180 ms): for each stop, how many px of its painted copy
 * cover the header at the worst frame. */
const medir = (page, y) => page.evaluate(async (y) => {
  scrollTo(0, y)
  const peor = {}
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
  const copia = [...document.querySelectorAll('main section h2, main section .salto, main section .cuerpo, main section .encabezado-parada')]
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
        const id = e.closest('section').id
        if (ancho > 0.5 && alto > 0.5) peor[id] = Math.max(peor[id] ?? 0, Math.round(alto))
      }
    }
  } while (performance.now() - inicio < 220)
  return peor
}, y)

const browser = await chromium.launch()

/** One viewport: every sweep, then the resting places again. */
async function leerTamano([width, height, reducedMotion = 'no-preference']) {
  const nombre = `${width}x${height}${reducedMotion === 'reduce' ? ' reduced motion' : ''}`
  const movil = width < 601
  const context = await browser.newContext({ viewport: { width, height }, isMobile: movil, hasTouch: movil, reducedMotion })
  const page = await context.newPage()
  await page.route('**/vivoSecciones*.js', (route) => route.abort())
  await page.goto(`${origin.replace(/\/$/, '')}/escena/`, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('sin-webgl')), false,
    'the page fell back to stills: this is not the layout the check is about')
  const bases = await page.evaluate((ids) => ids.map((id) => document.getElementById(id).offsetTop), PARADAS)
  const tope = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)

  const reposo = async () => {
    const todo = {}
    for (const [i, id] of PARADAS.entries()) {
      await medir(page, bases[i])
      todo[id] = await page.evaluate((id) => [...document.querySelectorAll(`#${id} h2, #${id} .salto, #${id} .cuerpo`)].map((e) => {
        const r = e.getBoundingClientRect()
        let o = 1
        for (let p = e; p; p = p.parentElement) o *= Number(getComputedStyle(p).opacity)
        return [...[r.left, r.top, r.width, r.height].map(Math.round), o]
      }), id)
      assert.ok(todo[id].every((r) => r[4] === 1), `${nombre}: the copy of ${id} is not visible at rest`)
    }
    return todo
  }
  const antes = await reposo()

  const choques = {}
  let medidas = 0
  const contar = async (y) => {
    medidas++
    for (const [id, px] of Object.entries(await medir(page, y))) {
      const c = choques[id] ??= { positions: 0, px: 0 }
      c.positions++
      c.px = Math.max(c.px, px)
    }
  }
  const recortar = (ys) => ys.map((y) => Math.max(0, Math.min(tope, y)))
  const pagina = Array.from({ length: Math.floor(tope / 20) + 1 }, (_, i) => i * 20)
  const alPasar = Array.from({ length: Math.floor(height / 20) + 1 }, (_, i) => i * 20)
  for (const base of bases) {
    for (const y of recortar(CERCA.map((d) => base + d))) await contar(y)
    for (const y of recortar([base + height, ...CERCA.map((d) => base + d).reverse()])) await contar(y)
  }
  for (const y of [...pagina, tope, ...[...pagina].reverse()]) await contar(y)
  for (const y of [0, ...bases.flatMap((b) => [b + Math.round(height * 0.6), b])]) await contar(Math.max(0, Math.min(tope, y)))
  // a section holding the keyboard focus does not fade: it must still stay out of the header
  await page.keyboard.press('Tab')
  for (const [i, id] of PARADAS.entries()) {
    await medir(page, bases[i])
    const enfocado = await page.evaluate((id) => {
      const a = document.querySelector(`#${id} .cuerpo a`)
      a.focus({ preventScroll: true })
      return a.matches(':focus-visible')
    }, id)
    assert.ok(enfocado, `${nombre}: no keyboard focus on a link of ${id}`)
    for (const y of recortar(alPasar.map((d) => bases[i] + d))) await contar(y)
    for (const y of recortar(alPasar.map((d) => bases[i] + d).reverse())) await contar(y)
    await page.evaluate(() => document.activeElement.blur())
  }
  assert.deepEqual(await reposo(), antes, `${nombre}: a resting place changed after scrolling`)
  // one jump to each stop, from the top of the page and from its end: no panel may keep a cut from where it was before the jump
  // (stop 4's panel moves to the bottom when data-parada changes, after the scroll that moved it)
  const cortados = []
  for (const [i, id] of PARADAS.entries()) {
    for (const [sentido, desde] of [['down', 0], ['up', tope]]) {
      for (const d of [-200, 0, 120, 200, 400]) {
        await medir(page, desde)
        await contar(Math.max(0, Math.min(tope, bases[i] + d)))
        const viejos = await page.evaluate(() => {
          const fondo = document.getElementById('acciones').getBoundingClientRect().bottom + 2
          return [...document.querySelectorAll('main section .encabezado-parada, main section .cuerpo')].flatMap((e) => {
            const puesto = Number(/^inset\(([\d.]+)px/.exec(e.style.clipPath)?.[1] ?? 0), debido = Math.max(0, fondo - e.getBoundingClientRect().top)
            return Math.abs(puesto - debido) > 1 ? [`${e.closest('section').id} ${e.className.split(' ')[0]} cut ${Math.round(puesto)}px, due ${Math.round(debido)}px`] : []
          })
        })
        if (viejos.length) cortados.push(`${nombre} jump ${sentido} to ${id}${d < 0 ? d : '+' + d}: ${viejos.join(', ')}`)
      }
    }
  }
  await context.close()
  return { nombre, medidas, choques, antes, cortados }
}

/** Stop 3 on a phone: the Redes panel sits under the header with the gap stop 1's copy has (owner, iPhone, 2026-12-24). */
async function leerRedes([width, height]) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  await page.route('**/vivoSecciones*.js', (route) => route.abort())
  await page.goto(`${origin.replace(/\/$/, '')}/escena/`, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  /** Scrolls to `p` screens past the top of a stop, lets the fade end and reads its panel against everything painted. */
  const leer = (id, p) => page.evaluate(async ([id, p]) => {
    scrollTo(0, document.getElementById(id).offsetTop + p * innerHeight)
    await new Promise((r) => setTimeout(r, 400))
    const opacidad = (e) => { let o = 1; for (; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o }
    const panel = [...document.querySelectorAll(`#${id} .encabezado-parada, #${id} .cuerpo`)]
    const rects = panel.map((e) => e.getBoundingClientRect())
    const arriba = Math.min(...rects.map((r) => r.top)), abajo = Math.max(...rects.map((r) => r.bottom))
    const izq = Math.min(...rects.map((r) => r.left)), der = Math.max(...rects.map((r) => r.right))
    const cabecera = [...document.querySelectorAll('h1, #acciones > *')]
    const otros = [...cabecera, document.getElementById('escenas'),
      ...[...document.querySelectorAll('main section .encabezado-parada, main section .cuerpo')].filter((e) => !panel.includes(e) && opacidad(e) > 0.01)]
    return {
      hueco: Math.round(arriba - Math.max(...cabecera.map((e) => e.getBoundingClientRect().bottom))),
      choques: otros.filter((e) => {
        const r = e.getBoundingClientRect()
        // a panel scrolled away is cut to nothing but still has a box
        if (e.closest('main') && r.bottom <= 0) return false
        return r.width && r.bottom > arriba + 0.5 && r.top < abajo - 0.5 && r.right > izq && r.left < der
      }).map((e) => e.textContent.trim().slice(0, 20)),
      opacidad: panel.map(opacidad),
    }
  }, [id, p])
  const uno = await leer('cabina', 0), tres = await leer('caja', 0), viaje = await leer('caja', -0.5)
  const nombre = `${width}x${height}`
  const mal = []
  if (tres.hueco < 0 || tres.hueco > 24 || Math.abs(tres.hueco - uno.hueco) > 1) mal.push(`${nombre}: ${tres.hueco}px under the header`)
  if (tres.choques.length) mal.push(`${nombre}: over ${tres.choques.join(', ')}`)
  if (tres.opacidad.some((o) => o !== 1)) mal.push(`${nombre}: the panel is not visible at rest`)
  if (viaje.opacidad.some((o) => o !== 0)) mal.push(`${nombre}: the panel shows while the page travels`)
  console.log(`${nombre} stop 3: ${tres.hueco}px under the header (stop 1: ${uno.hueco}px)`)
  await context.close()
  return mal
}

try {
  const telefonos = [[390, 664], [390, 844], [375, 667], [430, 932]]
  // the last three read with reduced motion: nothing holds or fades there, the copy just scrolls
  const tamanos = await Promise.all([...telefonos, [1440, 900], [390, 664, 'reduce'], [390, 844, 'reduce'], [1440, 900, 'reduce']].map(leerTamano))
  const choques = {}
  for (const t of tamanos) {
    console.log(`${t.nombre}: ${t.medidas} positions, over the header: ${JSON.stringify(t.choques)}`)
    console.log(`${t.nombre} at rest: ${JSON.stringify(t.antes)}`)
    if (Object.keys(t.choques).length) choques[t.nombre] = t.choques
  }
  const redes = (await Promise.all(telefonos.map(leerRedes))).flat()
  const cortados = tamanos.flatMap((t) => t.cortados)
  console.log(`panels left with a stale cut after a jump: ${cortados.length}${cortados.map((c) => '\n  ' + c).join('')}`)
  assert.deepEqual({ choques, redes, cortados }, { choques: {}, redes: [], cortados: [] })
  console.log('header: ALL PASS')
} finally {
  await browser.close()
}
