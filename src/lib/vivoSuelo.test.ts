import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { RADIO_NEUMATICO, RUEDAS_TRASERAS } from './vivoSuelo'

const extras = new URL('../../public/vivo/camion_extras.glb', import.meta.url)
const glb = readFileSync(extras)
const jsonLength = glb.readUInt32LE(12)
const datos = JSON.parse(glb.toString('utf8', 20, 20 + jsonLength)) as {
  nodes: { name?: string; translation?: [number, number, number] }[]
}

describe('vivoSuelo', () => {
  test('rear tires sit on the road at the rear wheel nodes from the truck GLB', () => {
    for (const rueda of RUEDAS_TRASERAS) {
      const fuente = datos.nodes.find((n) => n.name === rueda.nombre)
      expect(fuente?.translation).toBeDefined()
      rueda.posicion.forEach((valor, eje) => expect(valor).toBeCloseTo(fuente!.translation![eje], 5))
      expect(Math.abs(rueda.posicion[1] - RADIO_NEUMATICO)).toBeLessThan(0.002)
    }
    expect(RUEDAS_TRASERAS.map((r) => r.nombre)).toEqual(['rueda0', 'rueda1'])
  })
})
