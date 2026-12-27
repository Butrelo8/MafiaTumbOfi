import { expect, test } from 'bun:test'
import {
  adornos, ALCANCE_CASA, ALDEA, altura, EDIFICIOS, enCorte, equis, GRUPOS_CASA, PERIODO, plantasAldea, poblado, PUESTO, TALLER, TRAMO, TRAMOS, VUELTAS,
} from './juegoOrilla'

const todo = poblado()
const casas = todo.filter((c) => c.modelo !== 'aviso')
const entre = (a: number, b: number, n: number) => Math.abs((((a - b + n / 2) % n) + n) % n - n / 2)
const vuelta = (v: number) => casas.filter((c) => Math.floor(c.d / PERIODO) === v)
const PLANTAS = ['mata', 'arbusto', 'agave', 'roca', 'arbol']

test('every house stands beyond the fence, out of the cutting, clear of the shop, the trailer and the other houses', () => {
  expect(casas.length).toBeGreaterThan(30)
  for (const c of casas) {
    const alcance = EDIFICIOS.find((x) => x.nombre === c.modelo)!.alcance
    expect(alcance).toBeLessThanOrEqual(ALCANCE_CASA)
    expect(c.e - alcance).toBeGreaterThan(8)
    expect(c.d).toBeGreaterThanOrEqual(0)
    expect(c.d).toBeLessThan(ALDEA)
    const d = c.d % PERIODO
    for (let k = -ALCANCE_CASA; k <= ALCANCE_CASA; k++) expect(enCorte(c.lado, d + k)).toBeLessThan(0.05)
    if (c.lado === 1) {
      expect(entre(d, TALLER.d, PERIODO) > TALLER.radio + alcance || c.e - alcance > TALLER.e + TALLER.radio).toBe(true)
      expect(entre(d, PUESTO.d, PERIODO) > PUESTO.largo + alcance || c.e - alcance > PUESTO.e + PUESTO.der).toBe(true)
    }
    for (const o of casas) if (o !== c && o.lado === c.lado) expect(Math.hypot(entre(o.d, c.d, ALDEA), o.e - c.e)).toBeGreaterThan(2 * ALCANCE_CASA)
  }
})

test('every building named has its model', async () => {
  for (const { nombre } of EDIFICIOS) expect(await Bun.file(`public/juego/${nombre}.glb`).exists()).toBe(true)
})

test('open land between the groups holds from one pass to the next', () => {
  for (const lado of [-1, 1]) {
    const en = casas.filter((c) => c.lado === lado).map((c) => c.d).sort((a, b) => a - b)
    const huecos = en.map((d, k) => (k ? d - en[k - 1] : d + ALDEA - en.at(-1)!)).filter((h) => h >= 35)
    expect(huecos.length).toBeGreaterThan(5)
    for (const h of huecos) expect(h).toBeGreaterThan(50)
  }
})

test('the houses come in groups of two or three with open land between, and the shop has one beside it every pass', () => {
  for (let v = 0; v < VUELTAS; v++) for (const lado of [-1, 1]) {
    const en = vuelta(v).filter((c) => c.lado === lado).map((c) => c.d).sort((a, b) => a - b)
    const grupos: number[][] = []
    for (const d of en) if (grupos.length && d - grupos.at(-1)!.at(-1)! < 35) grupos.at(-1)!.push(d); else grupos.push([d])
    for (const g of grupos) {
      expect(g.length).toBeGreaterThanOrEqual(2)
      expect(g.length).toBeLessThanOrEqual(3)
    }
    for (let k = 1; k < grupos.length; k++) expect(grupos[k][0] - grupos[k - 1].at(-1)!).toBeGreaterThan(55)
    if (lado === 1) expect(en.some((d) => d % PERIODO > TALLER.d && d % PERIODO < TALLER.d + 50)).toBe(true)
  }
})

test('one pass is not the next, the two sides are their own, and the same seed gives the same village', () => {
  const firma = (v: number) => vuelta(v).map((c) => `${c.modelo} ${c.lado} ${Math.round(c.d % PERIODO)} ${c.tono} ${c.giro.toFixed(1)}`).join()
  for (let v = 0; v < VUELTAS; v++) {
    expect(firma(v)).not.toBe(firma((v + 1) % VUELTAS))
    // nor the same plots filled
    const lugares = (n: number) => GRUPOS_CASA.map((g) => vuelta(n).filter((c) => c.lado === g.lado && entre(c.d % PERIODO, g.lugares[0][0], PERIODO) < 35).length).join('')
    expect(lugares(v)).not.toBe(lugares((v + 1) % VUELTAS))
  }
  const sitios = (lado: number) => GRUPOS_CASA.filter((g) => g.lado === lado).flatMap((g) => g.lugares.map((l) => l.join())).join()
  expect(sitios(-1)).not.toBe(sitios(1))
  expect(poblado()).toEqual(todo)
})

test('the ground is level under every house and nothing grows through it', () => {
  for (const c of casas) {
    const y = altura(c.lado, c.e, c.d)
    for (let a = -ALCANCE_CASA; a <= ALCANCE_CASA; a += 1) for (let b = -ALCANCE_CASA; b <= ALCANCE_CASA; b += 1)
      expect(Math.abs(altura(c.lado, c.e + a, c.d + b) - y)).toBeLessThan(0.25)
  }
  for (let i = 0; i < TRAMOS; i++) for (const o of adornos(i)) {
    if (!PLANTAS.includes(o.clase)) continue
    for (const c of casas) expect(Math.abs(o.x - equis(c.lado, c.e)) < 3 && entre(i * TRAMO + o.z, c.d, PERIODO) < 3).toBe(false)
  }
  const plantas = plantasAldea()
  expect(plantas.length).toBeGreaterThan(60)
  for (const o of plantas) for (const c of casas) expect(Math.abs(o.x - equis(c.lado, c.e)) < 4 && Math.abs(o.z - c.d) < 4).toBe(false)
})
