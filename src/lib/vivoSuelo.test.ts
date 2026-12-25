import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { Group, Mesh, MeshBasicMaterial } from 'three'
import { agregarSuelo, NEUMATICOS, RADIO_NEUMATICO, RUEDAS_TRASERAS } from './vivoSuelo'

const extras = new URL('../../public/vivo/camion_extras.glb', import.meta.url)
const glb = readFileSync(extras)
const jsonLength = glb.readUInt32LE(12)
const datos = JSON.parse(glb.toString('utf8', 20, 20 + jsonLength)) as {
  nodes: { name?: string; translation?: [number, number, number] }[]
}

/** A canvas that fills the way WebKit's gradients read back: alpha falls to 0 and the faint texels are not the fill's colour. */
function lienzoConRuido() {
  const canvas = { width: 0, height: 0, getContext: () => ctx }
  let texeles: Uint8ClampedArray | undefined, color = [0, 0, 0]
  const datos = () => (texeles ??= new Uint8ClampedArray(canvas.width * canvas.height * 4))
  const ctx = {
    fillStyle: null as unknown,
    save() {}, restore() {}, translate() {}, scale() {},
    createRadialGradient: () => ({ addColorStop: (_: number, c: string) => { color = c.match(/[\d.]+/g)!.slice(0, 3).map(Number) } }),
    fillRect() {
      const d = datos()
      for (let i = 0, n = 0; i < d.length; i += 4, n++) {
        const a = n % 256, ruido = a < 32 ? n % 7 : 0
        d.set([color[0] - ruido, color[1], color[2] - 2 * ruido, a], i)
      }
    },
    getImageData: () => ({ data: datos().slice(), width: canvas.width, height: canvas.height }),
    putImageData: (i: { data: Uint8ClampedArray }) => { texeles = i.data.slice() },
  }
  return canvas
}

function conLienzoFalso<T>(hacer: () => T) {
  const antes = globalThis.document
  globalThis.document = { createElement: lienzoConRuido } as unknown as Document
  try { return hacer() } finally { globalThis.document = antes }
}

describe('vivoSuelo', () => {
  test('the light canvases are one flat colour under the alpha, on a phone and on a desktop', () => {
    for (const telefono of [true, false]) {
      const { grupo } = conLienzoFalso(() => agregarSuelo(new Group(), telefono))
      const luces = (grupo.children as Mesh[]).filter((m) => m.name !== 'sombra_contacto')
      expect(luces.map((m) => m.name)).toEqual([telefono ? 'luz_trasera' : 'asfalto', 'luz_calavera', 'luz_calavera'])
      for (const m of luces) {
        const lienzo = (m.material as MeshBasicMaterial).map!.image as ReturnType<typeof lienzoConRuido>
        const { data } = lienzo.getContext().getImageData()
        let sucios = 0, alfaMovida = 0
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] !== 255 || data[i + 1] !== 255 || data[i + 2] !== 255) sucios++
          if (data[i + 3] !== (i / 4) % 256) alfaMovida++
        }
        expect({ capa: m.name, sucios, alfaMovida }).toEqual({ capa: m.name, sucios: 0, alfaMovida: 0 })
      }
    }
  })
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
