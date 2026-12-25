import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { NEUMATICOS, RADIO_NEUMATICO, RUEDAS_TRASERAS } from './vivoSuelo'

const extras = new URL('../../public/vivo/camion_extras.glb', import.meta.url)
const glb = readFileSync(extras)
const jsonLength = glb.readUInt32LE(12)
const datos = JSON.parse(glb.toString('utf8', 20, 20 + jsonLength)) as {
  nodes: { name?: string; translation?: [number, number, number] }[]
}

describe('vivoSuelo', () => {
  test('the streamed exterior retains the original front wheels', () => {
    const carga = readFileSync(new URL('../../public/vivo/parada-carga.glb', import.meta.url))
    const json = JSON.parse(carga.toString('utf8', 20, 20 + carga.readUInt32LE(12))) as typeof datos
    for (const nombre of ['rueda2', 'rueda3']) {
      expect(json.nodes.find((n) => n.name === nombre)?.translation).toEqual(datos.nodes.find((n) => n.name === nombre)?.translation)
    }
  })
  test('rear tires sit on the road at the rear wheel nodes from the truck GLB', () => {
    for (const rueda of RUEDAS_TRASERAS) {
      const fuente = datos.nodes.find((n) => n.name === rueda.nombre)
      expect(fuente?.translation).toBeDefined()
      rueda.posicion.forEach((valor, eje) => expect(valor).toBeCloseTo(fuente!.translation![eje], 5))
      expect(Math.abs(rueda.posicion[1] - RADIO_NEUMATICO)).toBeLessThan(0.002)
    }
    expect(RUEDAS_TRASERAS.map((r) => r.nombre)).toEqual(['rueda0', 'rueda1'])
  })
  test('the contact shadow has a patch where each of the four tyres meets the road', () => {
    for (const nombre of ['rueda0', 'rueda1', 'rueda2', 'rueda3']) {
      const [x, , z] = datos.nodes.find((n) => n.name === nombre)!.translation!
      expect(NEUMATICOS.some(([nx, nz]) => Math.hypot(nx - x, nz - z) < 0.15)).toBe(true)
    }
  })
})
