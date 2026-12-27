// The wheels built from the nodes parada-carga.glb ships (names, materials, axle positions; dummy geometry) turn with the road.
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3 } from 'three'
import { girarRuedas, materialEstela, montarRuedas } from './vivoRuedas'
import { RADIO_NEUMATICO, RUEDAS_TRASERAS } from './vivoSuelo'

function carga() {
  const glb = readFileSync(new URL('../../public/vivo/parada-carga.glb', import.meta.url))
  const json = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
  const camion = new Group()
  for (const n of json.nodes.filter((n: { name?: string }) => /^rueda\d$/.test(n.name ?? ''))) {
    const rueda = new Group()
    rueda.name = n.name
    rueda.position.fromArray(n.translation)
    for (const p of json.meshes[n.mesh].primitives) rueda.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial({ name: json.materials[p.material].name })))
    camion.add(rueda)
  }
  return camion
}

const materiales = (o: Object3D) => o.children.filter((m) => (m as Mesh).isMesh).map((m) => ((m as Mesh).material as MeshStandardMaterial).name).sort()
function conCanvasFalso<T>(hacer: () => T) {
  const antes = globalThis.document
  const contexto = { fillRect() {}, beginPath() {}, arc() {}, stroke() {} }
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => contexto }) } as unknown as Document
  try { return hacer() } finally { globalThis.document = antes }
}

describe('vivoRuedas', () => {
  const camion = carga()
  const ruedas = montarRuedas(camion, () => {}, null)
  /** Where the point at the top of the tyre is, from the axle, after `d` metres. */
  const marca = (i: number, d: number) => {
    girarRuedas(ruedas, d, true)
    camion.updateMatrixWorld(true)
    const eje = ruedas.giros[i].getWorldPosition(new Vector3())
    return { eje, p: ruedas.giros[i].localToWorld(new Vector3(0, RADIO_NEUMATICO, 0)).sub(eje) }
  }

  test('four wheels, each on its axle, the calipers left still', () => {
    expect(ruedas.giros.map((g) => g.name).sort()).toEqual(['giro_rueda0', 'giro_rueda1', 'giro_rueda2', 'giro_rueda3'])
    for (const { nombre, posicion } of RUEDAS_TRASERAS) expect(camion.getObjectByName(nombre)!.position.toArray()).toEqual([...posicion])
    for (const g of ruedas.giros) {
      expect(materiales(g)).toEqual(['web_cromo', 'web_disco', 'web_goma', 'web_rin_negro', 'web_rin_plata'])
      expect(materiales(g.parent!)).toEqual(['web_aluminio', 'web_plastico'])
    }
  })

  test('angle is road distance over the tyre radius, rolling forward, all in step', () => {
    for (let i = 0; i < 4; i++) {
      const quieto = marca(i, 0)
      for (const d of [0.1, 0.5, 19.2, 192.3]) {
        const { eje, p } = marca(i, d)
        expect(eje.distanceTo(quieto.eje)).toBeLessThan(1e-9) // no wobble
        expect(p.x).toBeCloseTo(0, 9)
        expect(p.y).toBeCloseTo(RADIO_NEUMATICO * Math.cos(d / RADIO_NEUMATICO), 9)
        expect(p.z).toBeCloseTo(-RADIO_NEUMATICO * Math.sin(d / RADIO_NEUMATICO), 9) // the top goes toward -z, the truck's front
      }
    }
  })

  test('the flat rim streak keeps its transparent double-sided material in one pass', () => {
    const material = conCanvasFalso(() => materialEstela())
    expect({ side: material.side, transparent: material.transparent, depthWrite: material.depthWrite, forceSinglePass: material.forceSinglePass })
      .toEqual({ side: DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true })
  })
})
