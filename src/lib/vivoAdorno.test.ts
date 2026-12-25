// The hood ornament in the files the site ships and cuts from: whole letters standing on a bolted plinth (it shipped sunk
// 11 cm into the hood, without plinth or bolts, 2 cm off-centre; owner, 2026-12-24).
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

const CENTRO = 1.72 // the truck's centre line
const COFRE = 1.1658 // the hood's height under the ornament's middle

for (const nombre of ['parada-carroceria.glb', 'escena.glb']) {
  test(`${nombre}: the ornament stands whole on its plinth, on the hood, centred`, () => {
    const glb = readFileSync(new URL(`../../public/vivo/${nombre}`, import.meta.url))
    const json = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
    const i = json.nodes.findIndex((n: any) => n.name === 'pp_emblema.005')
    const t = [0, 0, 0]
    for (let n = i; n >= 0; n = json.nodes.findIndex((p: any) => p.children?.includes(n))) json.nodes[n].translation?.forEach((v: number, k: number) => (t[k] += v))
    const piezas = Object.fromEntries(json.meshes[json.nodes[i].mesh].primitives.map((p: any) => {
      const a = json.accessors[p.attributes.POSITION]
      return [json.materials[p.material].name, { lo: a.min.map((v: number, k: number) => v + t[k]), hi: a.max.map((v: number, k: number) => v + t[k]) }]
    }))
    expect(Object.keys(piezas).sort()).toEqual(['pp_oro_marca', 'pp_peana', 'pp_perno', 'pp_sombra'])
    const letras = piezas.pp_oro_marca, peana = piezas.pp_peana
    expect(letras.hi[1] - letras.lo[1]).toBeCloseTo(0.145, 2) // the size the owner picked
    expect((letras.lo[0] + letras.hi[0]) / 2).toBeCloseTo(CENTRO, 2)
    expect(letras.lo[1]).toBeGreaterThan(COFRE) // no foot under the paint
    expect(letras.lo[1]).toBeLessThan(peana.hi[1]) // and none floating over the plinth
    expect(peana.lo[1]).toBeLessThan(COFRE)
    expect(peana.hi[0] - peana.lo[0]).toBeGreaterThan(letras.hi[0] - letras.lo[0])
  })
}
