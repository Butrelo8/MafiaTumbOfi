// 2026-12-26, Safari check: tapping "Sonido" only flipped aria-pressed, with nothing to see or hear.
import { afterAll, describe, expect, test } from 'bun:test'
import { abrir, cargarChromium, construir } from './lib/escena.mjs'

const chromium = cargarChromium()

/** Records every horn: one AudioContext each, with the tones it started. */
const audioFalso = () => {
  window.bocinas = []
  window.AudioContext = class {
    constructor() { Object.assign(this, { state: 'running', currentTime: 0, destination: {}, tonos: 0 }); window.bocinas.push(this) }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} } }
    createOscillator() { return { frequency: {}, connect() {}, start: () => { this.tonos++ }, stop() {} } }
    close() { this.state = 'closed'; return Promise.resolve() }
  }
}
const bocinas = (page) => page.evaluate(() => window.bocinas.map((b) => `${b.state} ${b.tonos}`))
const boton = (page, pressed) => page.getByRole('button', { name: 'Sonido', exact: true, pressed })

const aspecto = (page) => page.evaluate(() => {
  const sonido = document.getElementById('sonido')
  const caja = (s) => { const { left, top, right, bottom } = document.querySelector(s).getBoundingClientRect(); return { left, top, right, bottom } }
  return {
    cajas: { titulo: caja('h1'), sonido: caja('#sonido'), contratar: caja('#acciones a') },
    fondo: getComputedStyle(sonido).backgroundColor,
    formas: [...sonido.querySelectorAll('path')].filter((p) => getComputedStyle(p).display !== 'none').map((p) => p.getAttribute('d')),
  }
})

describe.skipIf(!chromium)('/escena Sonido button', () => {
  let navegador
  afterAll(() => navegador?.close())
  const pagina = async (opciones) => {
    await construir()
    navegador ??= await chromium.launch()
    return abrir(navegador, { antes: audioFalso, ...opciones })
  }

  test('on sounds the horn once, off is silent and stops it, and every load starts off', async () => {
    const page = await pagina({ ancho: 390, alto: 844 })
    await boton(page, false).waitFor()
    expect(await bocinas(page)).toEqual([])
    await boton(page, false).click()
    expect(await bocinas(page)).toEqual(['running 2'])
    await boton(page, true).click()
    expect(await bocinas(page)).toEqual(['closed 2'])
    await boton(page, false).click()
    // the booking button still sounds it, and a new horn replaces the one playing
    await page.evaluate(() => {
      const cita = document.getElementById('placa-whatsapp')
      cita.addEventListener('click', (e) => e.preventDefault())
      cita.click()
    })
    expect(await bocinas(page)).toEqual(['closed 2', 'closed 2', 'running 2'])
    await page.reload()
    await boton(page, false).waitFor()
    expect(await bocinas(page)).toEqual([])
    await page.close()
  }, 900_000)

  for (const [ancho, alto] of [[360, 740], [390, 844], [1440, 900]]) {
    test(`${ancho}: on and off differ in shape and fill, and nothing moves or changes size`, async () => {
      const page = await pagina({ ancho, alto })
      const apagado = await aspecto(page)
      await boton(page, false).click()
      const prendido = await aspecto(page)
      expect(prendido.cajas).toEqual(apagado.cajas)
      expect(prendido.fondo).not.toBe(apagado.fondo)
      expect(prendido.formas).not.toEqual(apagado.formas)
      const { titulo, sonido, contratar } = apagado.cajas
      expect(sonido.left).toBeGreaterThanOrEqual(titulo.right)
      expect(contratar.left).toBeGreaterThanOrEqual(sonido.right)
      expect(contratar.right).toBeLessThanOrEqual(ancho)
      expect(sonido.bottom - sonido.top).toBeGreaterThanOrEqual(44)
      await page.close()
    }, 900_000)
  }
})
