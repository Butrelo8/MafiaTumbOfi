import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { CORTES, evaluar, fovVertical, PARADAS, prioridadRecursos, requisitos, solicitudes, type Parada, type V3 } from './vivoRuta'

// The approved cameras are read from the ticket-19 file itself, the oracle: the route module must hold them exactly.
const JSON_STILLS = new URL('../../docs/wayfinder/escenas/assets/19-stills/cameras.json', import.meta.url)
const aprobadas = JSON.parse(readFileSync(JSON_STILLS, 'utf8')).stills as Record<string, { pos: V3; mira: V3; lens: number; fov_h_deg: number }>
const CLAVES = ['19-stop1-consola-v', '19-stop2-techo-v', '19-stop3-fechas-v', '19-stop4-trasera-b-v']

const igual = (v: Parada, e: Parada) => {
  v.pos.forEach((x, k) => expect(x).toBeCloseTo(e.pos[k], 9))
  v.mira.forEach((x, k) => expect(x).toBeCloseTo(e.mira[k], 9))
  expect(v.lens).toBeCloseTo(e.lens, 9)
}
const medio = (a: Parada, b: Parada): Parada => ({
  pos: a.pos.map((x, k) => (x + b.pos[k]) / 2) as V3, mira: a.mira.map((x, k) => (x + b.mira[k]) / 2) as V3, lens: (a.lens + b.lens) / 2,
})

describe('vivoRuta: four approved stops, three cuts', () => {
  test('the stops are the four approved stills, unchanged', () => {
    expect(PARADAS.length).toBe(4)
    CLAVES.forEach((k, i) => igual(PARADAS[i], aprobadas[k]))
  })

  test('entrada1 lands at the windshield stop position', () => {
    expect(CORTES[1].entrada.pos).toEqual(PARADAS[2].pos)
  })

  for (const i of [0, 1, 2]) {
    const [a, b, { salida, entrada }] = [PARADAS[i], PARADAS[i + 1], CORTES[i]]
    test(`leg ${i}: holds, eased moves and an instantaneous cut`, () => {
      for (const u of [0, 0.125, 0.25]) igual(evaluar(i + u), a)
      igual(evaluar(i + 0.375), medio(a, salida)) // smoothstep(0.5) = 0.5
      igual(evaluar(i + 0.5 - 1e-8), salida) // approaches the outgoing pose, not the incoming one
      igual(evaluar(i + 0.5), entrada)
      igual(evaluar(i + 0.625), medio(entrada, b))
      for (const u of [0.75, 0.875, 1]) igual(evaluar(i + u), b)
      // no interpolated crossing: just before the cut the camera is within a hair of the outgoing pose and just after of the incoming one
      const [antes, despues] = [evaluar(i + 0.5 - 1e-6), evaluar(i + 0.5)]
      expect(Math.hypot(...antes.pos.map((x, k) => x - salida.pos[k]))).toBeLessThan(1e-4)
      expect(Math.hypot(...despues.pos.map((x, k) => x - entrada.pos[k]))).toBe(0)
      expect(Math.hypot(...antes.pos.map((x, k) => x - despues.pos[k]))).toBeGreaterThan(0.5)
    })
  }

  test('settled and actual follow the quarter and the cut', () => {
    for (const i of [0, 1, 2]) {
      expect(evaluar(i).actual).toBe(i)
      expect(evaluar(i + 0.25).reposo).toBe(true)
      expect(evaluar(i + 0.3).reposo).toBe(false)
      expect(evaluar(i + 0.5 - 1e-8).actual).toBe(i)
      expect(evaluar(i + 0.5).actual).toBe(i + 1)
      expect(evaluar(i + 0.75).reposo).toBe(true)
      expect(evaluar(i + 0.75).actual).toBe(i + 1)
    }
  })

  test('clamps outside the rail and ends on rear B', () => {
    igual(evaluar(-2), PARADAS[0])
    igual(evaluar(3), PARADAS[3])
    igual(evaluar(7), PARADAS[3])
    expect(evaluar(3).actual).toBe(3)
    expect(evaluar(3).reposo).toBe(true)
  })

  test('rear B steps back and centers only on portrait; landscape keeps the approved still', () => {
    const telefono = evaluar(3, 390 / 844)
    expect(telefono.pos).toEqual([1.72, -4.5, 1.5])
    expect(telefono.mira).toEqual([1.72, -2, 1])
    expect(telefono.lens).toBe(28)
    igual(evaluar(3, 1440 / 900), PARADAS[3])
    igual(evaluar(3), PARADAS[3])
  })

  test('the same position gives the same view whichever way it was reached; holds do not move; samples are sane', () => {
    const ps = Array.from({ length: 301 }, (_, k) => k / 100)
    const adelante = ps.map((p) => evaluar(p)), atras = [...ps].reverse().map((p) => evaluar(p)).reverse()
    expect(atras).toEqual(adelante)
    for (const v of adelante) {
      for (const x of [...v.pos, ...v.mira, v.lens]) expect(Number.isFinite(x)).toBe(true)
      expect(Math.hypot(...v.mira.map((x, k) => x - v.pos[k]))).toBeGreaterThan(0.1)
    }
    for (let k = 1; k < ps.length; k++) {
      if (adelante[k].reposo && adelante[k - 1].reposo && adelante[k].actual === adelante[k - 1].actual) igual(adelante[k], adelante[k - 1])
    }
  })

  test('requisitos: what each view needs before it may be shown', () => {
    expect(requisitos(0)).toEqual([])
    expect(requisitos(0.2)).toEqual([])
    expect(requisitos(0.3)).toEqual(['exterior']) // a move needs both ends
    expect(requisitos(1)).toEqual(['exterior'])
    expect(requisitos(1.3).sort()).toEqual(['camino', 'exterior', 'reparto'])
    expect(requisitos(2).sort()).toEqual(['camino', 'exterior', 'reparto'])
    expect(requisitos(3).sort()).toEqual(['camino', 'exterior'])
    expect(requisitos(0.8)).toEqual(['exterior']) // held at the roof
  })

  test('requests the destination and next cut before background resources', () => {
    expect(prioridadRecursos(0)).toEqual(['exterior', 'camino', 'reparto'])
    expect(prioridadRecursos(3)).toEqual(['exterior', 'camino', 'reparto'])
    expect(prioridadRecursos(2)).toEqual(['exterior', 'camino', 'reparto'])
    expect(solicitudes(0, { exterior: 'no', camino: 'no', reparto: 'no' })).toEqual(['exterior'])
    expect(solicitudes(0, { exterior: 'curso', camino: 'no', reparto: 'no' })).toEqual([])
    expect(solicitudes(0, { exterior: 'listo', camino: 'no', reparto: 'no' })).toEqual(['camino'])
    expect(solicitudes(3, { exterior: 'curso', camino: 'no', reparto: 'no' })).toEqual(['camino'])
    expect(solicitudes(2, { exterior: 'listo', camino: 'fallo', reparto: 'no' })).toEqual(['reparto'])
  })

  test('lens to fov: the stills\' own horizontal fov, portrait and landscape', () => {
    // horizontal fov back from the vertical one at the aspect; tolerance 0.01 degrees against the rounded cameras.json values
    const horizontal = (lens: number, w: number, h: number) => {
      const v = (fovVertical(lens, w / h) * Math.PI) / 360
      return (2 * Math.atan(Math.tan(v) * (w / h)) * 180) / Math.PI
    }
    const esperado = { 22: [58.93, 78.58], 30: [46.45, 61.93], 32: [44.04, 58.72] } as Record<number, number[]>
    for (const [lens, [vertical, apaisado]] of Object.entries(esperado)) {
      expect(Math.abs(horizontal(+lens, 390, 844) - vertical)).toBeLessThan(0.01)
      expect(Math.abs(horizontal(+lens, 1440, 900) - apaisado)).toBeLessThan(0.01)
    }
    // the approved lenses and the file's portrait fov agree
    CLAVES.forEach((k) => expect(Math.abs(horizontal(aprobadas[k].lens, 390, 844) - aprobadas[k].fov_h_deg)).toBeLessThan(0.01))
    expect(fovVertical(18, 16 / 9)).toBeCloseTo((2 * Math.atan(0.5625) * 180) / Math.PI, 6)
  })
})
