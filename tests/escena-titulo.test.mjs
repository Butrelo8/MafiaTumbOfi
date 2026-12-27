// 2026-12-26, Safari check: with Reduce Motion the sections turn opaque and `main` painted over the fixed title. Without WebGL
// (`sin-webgl`) the stills inside it did the same with motion on.
import { afterAll, describe, expect, test } from 'bun:test'
import { abrir, cargarChromium, construir } from './lib/escena.mjs'

const chromium = cargarChromium()

/** The fixed controls that are not on top at their own place. `pintura` turns pointer events on everywhere first: `main` has them
 * off, so a plain hit test goes straight through a section that paints over the title. */
const tapados = (page, pintura) => page.evaluate((pintura) => {
  const estilo = document.createElement('style')
  if (pintura) document.head.append(Object.assign(estilo, { textContent: '* { pointer-events: auto !important }' }))
  const malos = []
  for (const el of document.querySelectorAll('h1, #acciones button, #acciones a, #escenas button, #creditos')) {
    const r = el.getBoundingClientRect()
    if (!r.width) continue
    for (const x of [0.15, 0.5, 0.85]) {
      const arriba = document.elementFromPoint(r.left + r.width * x, r.top + r.height / 2)
      if (el.contains(arriba)) continue
      malos.push(`${el.id || el.textContent.trim()} under ${arriba?.closest('[id]')?.id}`)
      break
    }
  }
  estilo.remove()
  return malos
}, pintura)

const CASOS = [['with Reduce Motion', 'reduce', ''], ['without WebGL', 'no-preference', 'sin-webgl']]

describe.skipIf(!chromium).each(CASOS)('/escena %s', (_, reducedMotion, clase) => {
  let navegador
  afterAll(() => navegador?.close())

  for (const [ancho, alto] of [[360, 740], [390, 844], [1440, 900]]) {
    test(`${ancho}: title, header, tabs and credits stay on top down the whole page`, async () => {
      await construir()
      navegador ??= await chromium.launch()
      const page = await abrir(navegador, { ancho, alto, reducedMotion })
      // the class respaldo() in vivoSecciones.ts puts on <html> when there is no WebGL
      if (clase) await page.evaluate((clase) => document.documentElement.classList.add(clase), clase)
      // the four stops, and every half screen between the top and the end
      const alturas = await page.evaluate(() => {
        const paradas = [...document.querySelectorAll('main section')].map((s) => Math.round(s.getBoundingClientRect().top + scrollY))
        for (let y = 0; y < document.documentElement.scrollHeight - innerHeight / 2; y += innerHeight / 2) paradas.push(y)
        return paradas
      })
      const malos = []
      for (const y of alturas) {
        await page.evaluate((y) => scrollTo(0, y), y)
        for (const pintura of [true, false]) malos.push(...(await tapados(page, pintura)).map((m) => `y=${y} ${m}`))
      }
      expect(malos).toEqual([])
      await page.close()
    }, 900_000)
  }
})
