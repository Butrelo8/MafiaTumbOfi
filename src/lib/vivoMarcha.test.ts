import { describe, expect, test } from 'bun:test'
import vivo from '../../public/vivo/vivo.json'
import { ENTRE_DIBUJOS, crearMarcha, velocidadEn, type Lectura } from './vivoMarcha'

const CUADRO = 1 / 60
/** Runs `segundos` of ride at 60 frames a second and returns every redraw with its time. */
function rodar(marcha: ReturnType<typeof crearMarcha>, segundos: number, vivo = true) {
  const dibujos: (Lectura & { t: number })[] = []
  for (let i = 1; i <= segundos * 60; i++) {
    const d = marcha.tic(i * CUADRO, CUADRO, vivo)
    if (d) dibujos.push({ ...d, t: i * CUADRO })
  }
  return dibujos
}

describe('instrument glass speed (ticket 47)', () => {
  test('starts on the speed of the road in km/h, which is what the still shows', () => {
    expect(crearMarcha(vivo.velocidad).inicial.kmh).toBe(Math.round(vivo.velocidad * 3.6))
    expect(velocidadEn(vivo.velocidad * 3.6, 0)).toBe(vivo.velocidad * 3.6)
  })

  test('drifts by a few km/h around the road and never jumps', () => {
    const base = vivo.velocidad * 3.6, dibujos = rodar(crearMarcha(vivo.velocidad), 600)
    const vistas = dibujos.map((d) => d.kmh)
    expect(Math.max(...vistas) - Math.min(...vistas)).toBeGreaterThanOrEqual(4)
    expect(Math.max(...vistas.map((k) => Math.abs(k - base)))).toBeLessThanOrEqual(4)
    for (let i = 1; i < dibujos.length; i++) {
      expect(Math.abs(dibujos[i].kmh - dibujos[i - 1].kmh)).toBeLessThanOrEqual(1)
      expect(Math.abs(dibujos[i].rpm - dibujos[i - 1].rpm)).toBeLessThanOrEqual(0.021)
    }
  })

  test('redraws only when a shown value changes, at most four times a second', () => {
    const dibujos = rodar(crearMarcha(vivo.velocidad), 120)
    expect(dibujos.length).toBeGreaterThan(20)
    for (let i = 1; i < dibujos.length; i++) {
      expect(dibujos[i].t - dibujos[i - 1].t).toBeGreaterThanOrEqual(ENTRE_DIBUJOS - 1e-9)
      expect(dibujos[i].kmh === dibujos[i - 1].kmh && dibujos[i].rpm === dibujos[i - 1].rpm).toBe(false)
    }
  })

  test('is still when nothing may move (Reduce Motion, a frozen still)', () => {
    expect(rodar(crearMarcha(vivo.velocidad), 60, false)).toEqual([])
  })
})
