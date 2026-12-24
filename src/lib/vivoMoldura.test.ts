import { expect, test } from 'bun:test'
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three'
import { meterTira } from './vivoMoldura'

test('only the moulding strip moves into the body; badges stay', () => {
  // two strip vertices (one per side), then the rear star badge and the G63 lettering's neighbourhood
  const puntos = [0.871, 0.98, -2.4, -0.871, 0.98, -2.4, 0, 1.2, 2.6, 0.87, 0.98, 0.5]
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(puntos), 3))
  meterTira(new Group().add(new Mesh(g, new MeshStandardMaterial({ name: 'web_aluminio' }))))
  const x = [0, 1, 2, 3].map((i) => +g.attributes.position.getX(i).toFixed(3))
  expect(x).toEqual([0.87, -0.87, 0, 0.87])
  expect(g.attributes.position.getZ(2)).toBeCloseTo(2.6)
})
