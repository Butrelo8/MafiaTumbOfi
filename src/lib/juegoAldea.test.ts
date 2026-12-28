import { expect, test } from 'bun:test'
import {
  adornos, ALDEA, altura, EDIFICIOS, enCorte, equis, ESPECTACULAR, fuera, huella, LUGARES, PASADAS, PERIODO, PLAZA, plantasAldea, poblado, POSTES,
  PUESTO, SITIOS, TALLER, TRAMO, TRAMOS, VUELTAS, type Casa,
} from './juegoOrilla'

const todo = poblado()
const entre = (a: number, b: number, n: number) => Math.abs((((a - b + n / 2) % n) + n) % n - n / 2)
const cosas = todo.filter((c) => c.lugar !== 'poste')
const PLANTAS = ['mata', 'arbusto', 'agave', 'roca', 'arbol']

test('every model named has its file, and every place its models', async () => {
  for (const { nombre } of EDIFICIOS) expect(await Bun.file(`public/juego/${nombre}.glb`).exists()).toBe(true)
  const nombres = [...EDIFICIOS.map((m) => m.nombre), 'casa']
  for (const piezas of Object.values(LUGARES)) for (const p of piezas) expect(nombres).toContain(p.modelo)
  const puestos = new Set(todo.map((c) => c.modelo))
  for (const { nombre } of EDIFICIOS) expect(puestos).toContain(nombre)
})

test('everything stands past the verge, out of the cutting, clear of the shop, the trailer, the plaza and each other', () => {
  for (const c of cosas) {
    const h = huella(c), d = c.d % PERIODO
    // ours past the ditch, the far side's short of nothing but its verge
    expect(c.e - h.e).toBeGreaterThan(c.modelo === 'aviso' ? 2 : c.lado > 0 ? 2.2 : 6)
    expect(c.d).toBeGreaterThanOrEqual(0)
    expect(c.d).toBeLessThan(ALDEA)
    for (let k = -h.d; k <= h.d; k++) expect(enCorte(c.lado, d + k)).toBeLessThan(0.05)
    if (c.lado === 1) {
      if (c.modelo !== 'aviso') expect(entre(d, TALLER.d, PERIODO) > TALLER.radio + h.d || c.e - h.e > TALLER.e + TALLER.radio).toBe(true)
      expect(entre(d, PUESTO.d, PERIODO) > PUESTO.largo + h.d || c.e - h.e > PUESTO.e + PUESTO.der).toBe(true)
      expect(d + h.d < PLAZA.desde || d - h.d > PLAZA.hasta).toBe(true)
      expect(entre(d, ESPECTACULAR.d, PERIODO) > 2.3 + h.d || c.e - h.e > ESPECTACULAR.e + 4.1).toBe(true)
    }
  }
  for (const a of todo) for (const b of todo) {
    if (a === b || a.lado !== b.lado) continue
    const p = huella(a), q = huella(b)
    const tocan = entre(a.d, b.d, ALDEA) < p.d + q.d && Math.abs(a.e - b.e) < p.e + q.e
    if (tocan) throw new Error(`${a.modelo} on ${b.modelo}, side ${a.lado} at ${a.d.toFixed(1)}`)
  }
})

test('no place is on the same side two passes running, and open land lies between places', () => {
  expect(PASADAS.length).toBe(VUELTAS)
  for (let v = 0; v < VUELTAS; v++) for (const lado of ['der', 'izq'] as const) {
    const de = (n: number) => PASADAS[n % VUELTAS][lado].filter(Boolean)
    for (const lugar of de(v)) expect(de(v + 1)).not.toContain(lugar)
  }
  for (const lado of [-1, 1]) {
    const marcas = SITIOS.filter((s) => s.lado === lado).map((s) => s.marcas)
    marcas.forEach(([a], k) => expect((a - marcas[(k + marcas.length - 1) % marcas.length][1] + PERIODO) % PERIODO).toBeGreaterThan(55))
  }
  expect(poblado()).toEqual(todo)
})

test('a phone always has something of ours coming, outside the cutting and the plaza', () => {
  // a phone's view takes in the near row from about 20 to 75 road metres ahead; the shop, the trailer and the billboard count
  const vistas = [...cosas.filter((c) => c.lado === 1 && c.e < 10 && !['aviso', 'barda', 'milpa', 'vacas'].includes(c.modelo)).map((c) => c.d),
    ...Array.from({ length: VUELTAS }, (_, v) => [v * PERIODO + TALLER.d, v * PERIODO + ESPECTACULAR.d, v * PERIODO + PUESTO.d]).flat()]
  let hay = 0, todos = 0
  for (let d = 0; d < ALDEA; d += 4) {
    const en = d % PERIODO
    // the cutting and the run up to it, and the plaza's approach
    if (en > 55 && en < 180 || en > 268 && en < 330) continue
    todos++
    if (vistas.some((o) => { const a = (o - d + ALDEA) % ALDEA; return a > 20 && a < 75 })) hay++
  }
  expect(hay / todos).toBeGreaterThan(0.9)
})

test('the power poles stand in one line, evenly, on one side', () => {
  const postes = todo.filter((c) => c.modelo === 'poste').map((c) => c.d).sort((a, b) => a - b)
  expect(new Set(todo.filter((c) => c.modelo === 'poste').map((c) => `${c.lado} ${c.e}`)).size).toBe(1)
  postes.forEach((d, k) => expect((postes[(k + 1) % postes.length] - d + ALDEA) % ALDEA).toBe(POSTES.cada))
})

test('the ground holds every model, and nothing grows through one', () => {
  const malos: string[] = []
  for (const c of cosas) {
    const h = huella(c), y = altura(c.lado, c.e, c.d)
    // neither sunk nor on stilts: the ground under its footprint stays by its middle's height
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
      const dif = altura(c.lado, c.e + a * h.e, c.d + b * h.d) - y
      if (Math.abs(dif) > (c.modelo === 'barda' ? 0.25 : 0.3)) malos.push(`${c.modelo} ${c.lado} d ${(c.d % PERIODO).toFixed(0)} e ${c.e.toFixed(1)}: ${dif.toFixed(2)}`)
    }
  }
  expect(malos).toEqual([])
  const dentro = (x: number, d: number, c: Casa, n: number) => Math.abs(x - equis(c.lado, c.e)) < huella(c).e * n && entre(d, c.d, PERIODO) < huella(c).d * n
  for (let i = 0; i < TRAMOS; i++) for (const o of adornos(i)) {
    if (!PLANTAS.includes(o.clase)) continue
    for (const c of cosas) expect(dentro(o.x, i * TRAMO + o.z, c, 0.9) && (o.x > 0 ? 1 : -1) === c.lado && fuera(o.x) > 0).toBe(false)
  }
  const plantas = plantasAldea()
  expect(plantas.length).toBeGreaterThan(80)
  for (const o of plantas) for (const c of cosas) expect(Math.abs(o.x - equis(c.lado, c.e)) < huella(c).e && entre(o.z, c.d, ALDEA) < huella(c).d).toBe(false)
})
