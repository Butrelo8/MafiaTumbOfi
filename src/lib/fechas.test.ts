import { describe, expect, test } from 'bun:test'
import { cargarFechas, etiquetaFecha, hoyMexico, leerFechas } from './fechas'

const fila = (extra: Record<string, unknown> = {}) => ({ fecha: '2026-12-20', hora: '21:00', ciudad: 'Xalapa', estado: 'Veracruz', lugar: 'Foro', post: 'https://www.instagram.com/p/abc/', boletos: null, ...extra })
const archivo = (fechas: unknown[], version: unknown = 1) => ({ version, fechas })
const HOY = '2026-12-17'

describe('leerFechas', () => {
  test('drops past rows and keeps today', () => {
    const r = leerFechas(archivo([fila({ fecha: '2026-12-16' }), fila({ fecha: HOY }), fila({ fecha: '2026-12-18' })]), HOY)
    expect(r.map((f) => f.fecha)).toEqual([HOY, '2026-12-18'])
  })
  test('sorts ascending', () => {
    const r = leerFechas(archivo([fila({ fecha: '2027-01-10' }), fila({ fecha: '2026-12-20' }), fila({ fecha: '2026-12-30' })]), HOY)
    expect(r.map((f) => f.fecha)).toEqual(['2026-12-20', '2026-12-30', '2027-01-10'])
  })
  test('hora, lugar, estado and boletos may be null or absent', () => {
    const r = leerFechas(archivo([{ fecha: '2026-12-20', ciudad: 'Xalapa', post: 'https://www.instagram.com/p/abc/' }]), HOY)
    expect(r).toEqual([{ fecha: '2026-12-20', hora: null, ciudad: 'Xalapa', estado: null, lugar: null, post: 'https://www.instagram.com/p/abc/', boletos: null }])
  })
  test('drops rows without ciudad or post, with a bad date, or with a post that is not https', () => {
    const r = leerFechas(archivo([fila({ ciudad: null }), fila({ ciudad: '  ' }), fila({ post: null }), fila({ post: 'javascript:alert(1)' }), fila({ fecha: '5 de diciembre' }), fila({ fecha: null }), null, 'x']), HOY)
    expect(r).toEqual([])
  })
  test('a boletos link that is not https is ignored, the row stays', () => {
    const r = leerFechas(archivo([fila({ boletos: 'javascript:alert(1)' }), fila({ boletos: 'https://boletos.example/x' })]), HOY)
    expect(r.map((f) => f.boletos)).toEqual([null, 'https://boletos.example/x'])
  })
  test('another version, a missing list, or a non-object is the empty state', () => {
    expect(leerFechas(archivo([fila()], 2), HOY)).toEqual([])
    expect(leerFechas({ version: 1 }, HOY)).toEqual([])
    expect(leerFechas(null, HOY)).toEqual([])
    expect(leerFechas('texto', HOY)).toEqual([])
  })
  test('only past rows is the empty state', () => {
    expect(leerFechas(archivo([fila({ fecha: '2026-01-01' })]), HOY)).toEqual([])
  })
})

describe('hoyMexico', () => {
  test('23:30 in Mexico City is already the next day in UTC, and today is still the Mexico day', () => {
    const ahora = new Date('2026-12-18T05:30:00Z') // 23:30 CST on the 17th
    expect(hoyMexico(ahora)).toBe('2026-12-17')
    expect(leerFechas(archivo([fila({ fecha: '2026-12-17' })]), hoyMexico(ahora))).toHaveLength(1)
  })
  test('00:30 in Mexico City is the new day', () => {
    expect(hoyMexico(new Date('2026-12-18T06:30:00Z'))).toBe('2026-12-18')
  })
})

describe('etiquetaFecha', () => {
  test('keeps the day of the file, whatever the process time zone', () => {
    expect(etiquetaFecha('2026-12-05')).toContain('5')
    expect(etiquetaFecha('2026-12-05')).toMatch(/sáb/i)
  })
})

describe('cargarFechas', () => {
  const ahora = new Date('2026-12-17T18:00:00Z')
  const respuesta = (cuerpo: string, status = 200) => async () => new Response(cuerpo, { status })
  test('reads a valid file', async () => {
    const r = await cargarFechas('/x', respuesta(JSON.stringify(archivo([fila()]))) as typeof fetch, ahora)
    expect(r).toHaveLength(1)
  })
  test('a 404, invalid JSON and a rejected fetch are the empty state', async () => {
    expect(await cargarFechas('/x', respuesta('no', 404) as typeof fetch, ahora)).toEqual([])
    expect(await cargarFechas('/x', respuesta('{no json') as typeof fetch, ahora)).toEqual([])
    expect(await cargarFechas('/x', (async () => { throw new Error('offline') }) as typeof fetch, ahora)).toEqual([])
  })
})
