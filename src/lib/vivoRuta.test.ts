import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { APERTURA_ANGOSTA, aplicarVisibilidadReparto, desplazamientoVerticalPantalla, evaluar, fovVertical, PARADAS, prioridadRecursos, repartoVisible, requisitos, solicitudes } from './vivoRuta'

const stills = JSON.parse(readFileSync(new URL('../../docs/wayfinder/escenas/assets/19-stills/cameras.json', import.meta.url), 'utf8')).stills
const claves = ['19-r3-inside-b-v', '19-r3-front-b-v', '19-stop2-techo-v', '19-r3-rear-b-v']

describe('round-three route', () => {
  test('each stop holds the selected still camera at both viewport aspects', () => {
    claves.forEach((k, i) => {
      const { pos, mira, lens } = stills[k]
      expect(PARADAS[i]).toEqual({ pos, mira, lens })
      expect(evaluar(i)).toMatchObject({ pos, mira, lens, actual: i, reposo: true })
    })
  })
  test('a narrow screen changes only stop 1, and the cut to stop 2 stays', () => {
    expect(evaluar(0, true)).toMatchObject({ ...APERTURA_ANGOSTA, actual: 0, reposo: true })
    expect(evaluar(0.49999, true)).toMatchObject({ ...APERTURA_ANGOSTA, actual: 0 })
    for (const p of [0.5, 1, 1.7, 2, 2.5, 3]) expect(evaluar(p, true)).toEqual(evaluar(p))
  })
  test('the first two legs stay cuts; the last leg moves reversibly between roof and rear', () => {
    for (let i = 0; i < 2; i++) {
      expect(evaluar(i + 0.49999)).toMatchObject({ ...PARADAS[i], actual: i })
      expect(evaluar(i + 0.5)).toMatchObject({ ...PARADAS[i + 1], actual: i + 1 })
    }
    expect(evaluar(2)).toMatchObject({ ...PARADAS[2], actual: 2, reposo: true })
    expect(evaluar(3)).toMatchObject({ ...PARADAS[3], actual: 3, reposo: true })
    expect(evaluar(2.5)).toMatchObject({
      pos: PARADAS[2].pos.map((x, i) => (x + PARADAS[3].pos[i]) / 2),
      mira: PARADAS[2].mira.map((x, i) => (x + PARADAS[3].mira[i]) / 2), lens: 31, actual: 3, reposo: false,
    })
    const samples = Array.from({ length: 301 }, (_, i) => i / 100)
    expect(samples.map((p) => evaluar(p))).toEqual(samples.toReversed().map((p) => evaluar(p)).toReversed())
  })
  test('portrait horizontal field of view agrees with each selected still', () => {
    const aspect = 390 / 844
    for (const key of claves) {
      const verticalHalf = fovVertical(stills[key].lens, aspect) * Math.PI / 360
      const horizontal = 2 * Math.atan(Math.tan(verticalHalf) * aspect) * 180 / Math.PI
      expect(horizontal).toBeCloseTo(stills[key].fov_h_deg, 2)
    }
  })
  test('the opening card clears the phone copy and comes into frame on desktop', () => {
    expect(desplazamientoVerticalPantalla(
      { left: 130, top: 178, right: 268, bottom: 247 },
      [{ left: 16, top: 146, right: 280, bottom: 220 }, { left: 16, top: 228, right: 145, bottom: 272 }],
    )).toBe(110)
    expect(desplazamientoVerticalPantalla(
      { left: 554, top: -179, right: 909, bottom: -1 },
      [],
    )).toBe(203)
  })
  test('stream the complete exterior and cast before the front view', () => {
    expect(requisitos(0)).toEqual([])
    expect(requisitos(1)).toEqual(['exterior', 'reparto'])
    expect(prioridadRecursos(0)).toEqual(['exterior', 'reparto', 'camino'])
    expect(solicitudes(0, { exterior: 'no', reparto: 'no', camino: 'no' })).toEqual(['exterior'])
    expect(solicitudes(0, { exterior: 'listo', reparto: 'no', camino: 'no' })).toEqual(['reparto'])
  })
  test('the rear move waits for exterior and road assets', () => {
    expect(requisitos(2)).toEqual(['exterior'])
    expect(requisitos(2.01)).toEqual(['exterior', 'camino'])
    expect(requisitos(3)).toEqual(['exterior', 'camino'])
  })
  test('the cast hides only at the parked roof and restores before moving', () => {
    const mallas = [{ visible: true }, { visible: true }, { visible: true }]
    const conservar = [mallas[0], mallas[2]]
    expect(repartoVisible(2, true)).toBe(false)
    aplicarVisibilidadReparto(mallas, repartoVisible(2, true), conservar)
    expect(mallas.map((m) => m.visible)).toEqual([true, false, true])

    expect(repartoVisible(2, false)).toBe(true)
    aplicarVisibilidadReparto(mallas, repartoVisible(2, false), conservar)
    expect(mallas.map((m) => m.visible)).toEqual([true, true, true])
    expect(repartoVisible(3, true)).toBe(true)
    // not yet drawn: nothing is hidden, so the first draw's upload does not land on the way out of the roof
    expect(repartoVisible(2, true, false)).toBe(true)
  })
})
