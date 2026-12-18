import { describe, expect, test } from 'bun:test'
import { BufferAttribute, BufferGeometry, Camera, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { geometriaPantalla } from './vivoPantalla'

const centro = new Vector3(0.7, 1.2, -0.4)
const angulo = Math.PI / 5
const horizontal = new Vector3(1, 0, 0)
const vertical = new Vector3(0, Math.cos(angulo), Math.sin(angulo))
const normal = horizontal.clone().cross(vertical)

function pantalla() {
  const positions: number[] = []
  for (const x of [-1, 1]) for (const y of [-0.5, 0.5]) for (const z of [-0.08, 0.08]) {
    const p = centro.clone()
      .addScaledVector(horizontal, x)
      .addScaledVector(vertical, y)
      .addScaledVector(normal, z)
    positions.push(...p.toArray())
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  const mesh = new Mesh(geometry, new MeshBasicMaterial())
  mesh.name = 'g63_pantalla'
  return mesh
}

function assertInsideScreen(quad: BufferGeometry, screen: Mesh) {
  screen.geometry.computeBoundingBox()
  quad.computeBoundingBox()
  const inner = quad.boundingBox!
  const outer = screen.geometry.boundingBox!
  expect(inner.min.x).toBeGreaterThanOrEqual(outer.min.x)
  expect(inner.min.y).toBeGreaterThanOrEqual(outer.min.y)
  expect(inner.min.z).toBeGreaterThanOrEqual(outer.min.z)
  expect(inner.max.x).toBeLessThanOrEqual(outer.max.x)
  expect(inner.max.y).toBeLessThanOrEqual(outer.max.y)
  expect(inner.max.z).toBeLessThanOrEqual(outer.max.z)
}

describe('console release screen', () => {
  test('fits inside a tilted display and faces the camera', () => {
    const screen = pantalla()
    const camera = new Camera()
    camera.position.copy(centro).addScaledVector(normal, 4)
    const quad = geometriaPantalla(screen, camera)
    assertInsideScreen(quad, screen)

    const p = quad.attributes.position
    for (let i = 0; i < p.count; i++) {
      const point = new Vector3().fromBufferAttribute(p, i)
      expect(point.clone().sub(centro).dot(normal)).toBeCloseTo(0.082, 3)
    }
  })

  test('chooses the opposite face when the camera is behind the display', () => {
    const screen = pantalla()
    const camera = new Camera()
    camera.position.copy(centro).addScaledVector(normal, -4)
    const quad = geometriaPantalla(screen, camera)
    assertInsideScreen(quad, screen)
    const point = new Vector3().fromBufferAttribute(quad.attributes.position, 0)
    expect(point.sub(centro).dot(normal)).toBeCloseTo(-0.082, 3)
  })
})
