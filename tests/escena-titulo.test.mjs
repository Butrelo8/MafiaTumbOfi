// 2026-12-26, Safari check: with Reduce Motion the sections turn opaque and `main` painted over the fixed title.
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

describe.skipIf(!chromium)('/escena with Reduce Motion', () => {
  let navegador
  afterAll(() => navegador?.close())

  for (const [ancho, alto] of [[360, 740], [390, 844], [1440, 900]]) {
    test(`${ancho}: title, header, tabs and credits stay on top down the whole page`, async () => {
      await construir()
      navegador ??= await chromium.launch()
      const page = await abrir(navegador, { ancho, alto, reducedMotion: 'reduce' })
      const fin = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
      const malos = []
      for (let y = 0; y < fin + alto / 2; y += alto / 2) {
        await page.evaluate((y) => scrollTo(0, y), y)
        for (const pintura of [true, false]) malos.push(...(await tapados(page, pintura)).map((m) => `y=${y} ${m}`))
      }
      expect(malos).toEqual([])
      await page.close()
    }, 900_000)
  }
})
