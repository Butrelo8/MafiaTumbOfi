import { describe, expect, test } from 'bun:test'
import { BufferAttribute, BufferGeometry, Camera, Mesh, MeshBasicMaterial } from 'three'
import { geometriaPantalla } from './vivoPantalla'

function pantalla() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([
    -1, -0.5, -0.1, 1, -0.5, -0.1, 1, 0.5, 0.1, -1, 0.5, 0.1,
  ]), 3))
  const mesh = new Mesh(geometry, new MeshBasicMaterial())
  return mesh
}

describe('console release screen', () => {
  test('insets a wide quad on the camera-facing side of the mesh', () => {
    const screen = pantalla()
    const camera = new Camera()
    camera.position.z = 4
    const quad = geometriaPantalla(screen, camera)
    const p = quad.attributes.position
    expect(p.count).toBe(4)
    expect(p.getX(0)).toBeCloseTo(-0.86)
    expect(p.getY(0)).toBeCloseTo(-0.43)
    expect(p.getZ(0)).toBeCloseTo(0.102)
    expect(Array.from(quad.index!.array)).toEqual([0, 1, 2, 0, 2, 3])
  })

  test('chooses the opposite face when the camera is behind the screen', () => {
    const screen = pantalla()
    const camera = new Camera()
    camera.position.z = -4
    const quad = geometriaPantalla(screen, camera)
    expect(quad.attributes.position.getZ(0)).toBeCloseTo(-0.102)
  })
})
