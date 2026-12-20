import { describe, expect, test } from 'bun:test'
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector2, Vector3 } from 'three'
import { stills } from '../../docs/wayfinder/escenas/assets/19-stills/cameras.json'
import { fovVertical } from './vivoRuta'
import { geometriaPantalla, preservarPantallaRelease } from './vivoPantalla'

const parada = stills['19-r3-inside-b-v']
const convertir = ([x, y, z]: number[]) => new Vector3(x, z, -y)
const frente = [
  new Vector3(-0.34, -0.15, 0.02), new Vector3(0.34, -0.15, 0.02),
  new Vector3(0.34, 0.15, 0.02), new Vector3(-0.34, 0.15, 0.02),
]

function pantalla() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(frente.flatMap((p) => p.toArray())), 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }))
  mesh.name = 'g63_pantalla'
  mesh.position.copy(convertir(parada.mira))
  mesh.rotation.set(0.14, -0.11, 0.04)
  return mesh
}

function camara(ancho: number, alto: number) {
  const aspecto = ancho / alto
  const camera = new PerspectiveCamera(fovVertical(parada.lens, aspecto), aspecto, 0.1, 100)
  camera.position.copy(convertir(parada.pos))
  camera.lookAt(convertir(parada.mira))
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld(true)
  return camera
}

function proyectar(punto: Vector3, camera: PerspectiveCamera) {
  const aspecto = camera.aspect
  return new Vector2(punto.project(camera).x * aspecto, punto.y)
}

function dentro(punto: Vector2, poligono: Vector2[]) {
  const cruces = poligono.map((a, i) => {
    const b = poligono[(i + 1) % poligono.length]
    return (b.x - a.x) * (punto.y - a.y) - (b.y - a.y) * (punto.x - a.x)
  })
  return cruces.every((x) => x >= -1e-6) || cruces.every((x) => x <= 1e-6)
}

describe('console release screen', () => {
  test('marks the named glass so the static mesh merge preserves it', () => {
    const root = new Group()
    const screen = pantalla()
    root.add(screen)

    expect(preservarPantallaRelease(root)).toBe(screen)
    expect(screen.userData.solo).toBe(true)
  })

  test('keeps the 191-triangle baked patch when the split leaves a five-triangle name match first', () => {
    const root = new Group()
    const patch = (triangles: number) => {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3))
      geometry.setIndex(Array.from({ length: triangles * 3 }, (_, i) => i % 3))
      const mesh = new Mesh(geometry, new MeshBasicMaterial())
      mesh.name = 'g63_pantalla'
      return mesh
    }
    const first = patch(5)
    const front = patch(191)
    root.add(first, front)

    expect(preservarPantallaRelease(root)).toBe(front)
    expect(front.geometry.index!.count / 3).toBe(191)
    expect(front.userData.solo).toBe(true)
  })

  for (const [ancho, alto] of [[390, 844], [1440, 900]]) {
    test(`projects all four quad corners inside the stop 1 glass at ${ancho}`, () => {
      const screen = pantalla()
      const camera = camara(ancho, alto)
      const quad = geometriaPantalla(screen, camera)
      screen.updateWorldMatrix(true, false)

      const glass = frente.map((p) => proyectar(screen.localToWorld(p.clone()), camera))
      const overlay = [0, 8, 44, 36].map((i) => {
        const p = new Vector3().fromBufferAttribute(quad.getAttribute('position'), i)
        return proyectar(screen.localToWorld(p), camera)
      })

      for (const corner of overlay) expect(dentro(corner, glass)).toBe(true)
      expect(overlay[1].x - overlay[0].x).toBeCloseTo((overlay[2].y - overlay[1].y) * 2, 4)
    })
  }
})
