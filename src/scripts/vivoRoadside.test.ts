import { expect, test } from 'bun:test'
import { InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Texture, TextureLoader, Vector3 } from 'three'
import { roadside } from './vivoRoadside'

test('roadside chunks retain every original instance and bound each one', () => {
  const load = TextureLoader.prototype.load
  TextureLoader.prototype.load = (_url, onLoad) => {
    const texture = new Texture()
    onLoad?.(texture)
    return texture
  }
  try {
    const group = roadside(), found = new Map<number, string[]>(), kmBoards: InstancedMesh[] = []
    const matrix = new Matrix4()
    for (const child of group.children) {
      if (!(child instanceof InstancedMesh)) continue
      if (child.name === 'kilometraje') kmBoards.push(child)
      const color = (child.material as MeshBasicMaterial).color.getHex()
      const points = found.get(color) ?? []
      child.computeBoundingSphere()
      const positions = child.geometry.getAttribute('position')
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, matrix)
        points.push(`${matrix.elements[12]},${-matrix.elements[14]}`)
        for (let j = 0; j < positions.count; j++) {
          expect(child.boundingSphere!.containsPoint(new Vector3().fromBufferAttribute(positions, j).applyMatrix4(matrix))).toBe(true)
        }
      }
      found.set(color, points)
    }
    const posts: string[] = [], fences: string[] = [], shrubs: string[] = [], boards: string[] = [], closeBoard: string[] = []
    for (let k = -1; k <= 2; k++) for (let i = 0; i < 64; i++) for (const side of [-1, 1]) {
      const y = k * 768 + i * 12
      if ((i + (side > 0 ? 3 : 0)) % 17 !== 0) posts.push(`${side > 0 ? 5.8 : -5.5},${y}`)
      if ((i + (side > 0 ? 7 : 2)) % 13 > 1) fences.push(`${side > 0 ? 12 : -13},${y}`)
      if ((i + (side > 0 ? 2 : 0)) % 5 !== 0) shrubs.push(`${side > 0 ? 9 : -9},${y + (side > 0 ? 3 : 0)}`)
    }
    for (let k = -1; k <= 2; k++) for (let i = 0; i < 8; i++) {
      const point = `${k === 0 && i === 0 ? -6 : i % 2 ? 9.5 : -9.5},${k === 0 && i === 0 ? 7 : k * 768 + i * 96 + 48}`
      if (k === 0 && i === 0) closeBoard.push(point)
      else boards.push(point)
    }
    const rounded = (a: string[]) => a.map((p) => p.replace('5.800000190734863', '5.8')).sort()
    expect(rounded(found.get(0xaaa69a)!)).toEqual(posts.sort())
    expect(rounded(found.get(0xe8c487)!)).toEqual(posts.sort())
    expect(rounded(found.get(0x47443e)!)).toEqual(fences.sort())
    expect(rounded(found.get(0x242722)!)).toEqual(shrubs.sort())
    expect(rounded(found.get(0x77766d)!)).toEqual([...boards, ...closeBoard].sort())
    expect(kmBoards).toHaveLength(16)
    expect(kmBoards.reduce((n, mesh) => n + mesh.count, 0)).toBe(31)
    const closeBoards = group.children.filter((x) => x instanceof InstancedMesh && x.name === 'kilometraje-cerca') as InstancedMesh[]
    expect(closeBoards).toHaveLength(1)
    expect(closeBoards[0].count).toBe(1)
    const closePositions = closeBoards[0].geometry.getAttribute('position')
    expect(Math.min(...Array.from({ length: closePositions.count }, (_, i) => closePositions.getY(i)))).toBeCloseTo(0.5, 5)
    expect(Math.max(...Array.from({ length: closePositions.count }, (_, i) => closePositions.getY(i)))).toBeCloseTo(2.7, 5)
    for (const mesh of kmBoards) {
      expect(mesh.material).toHaveProperty('map')
      expect(mesh.geometry.getAttribute('uv').count).toBe(mesh.geometry.getAttribute('position').count)
      expect(mesh.geometry.index!.count).toBeGreaterThan(30)
      for (let i = 0; i < mesh.geometry.getAttribute('position').count; i++) expect(mesh.geometry.getAttribute('position').getZ(i)).toBe(0)
    }
    expect(closeBoards[0].material).toHaveProperty('map')
    expect(closeBoards[0].geometry.getAttribute('uv').count).toBe(closePositions.count)
    expect(group.children.filter((x) => x instanceof InstancedMesh).length).toBeGreaterThan(3)

    const shops = group.children.filter((x) => x.name === 'llantera')
    expect(shops).toHaveLength(4)
    for (const [i, shop] of shops.entries()) {
      expect(shop.position.z).toBe(-((i - 1) * 768))
      const positions = (shop as Mesh).geometry.getAttribute('position')
      expect([positions.getX(0), positions.getZ(0)]).toEqual([39, 21])
      expect([positions.getX(4), positions.getZ(4)]).toEqual([-45, -67])
    }

    const reflector = group.children.find((x) => x instanceof InstancedMesh && (x.material as MeshBasicMaterial).color.getHex() === 0xe8c487)!
    const material = reflector.material as MeshBasicMaterial
    const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>' }
    material.onBeforeCompile(shader as never, {} as never)
    group.destello(0.65)
    expect(shader.uniforms).toHaveProperty('uFuerza.value', 0.65)
    expect(shader.fragmentShader).toContain('smoothstep(-24.0, -12.0, vPoste.z)')
    expect(group.getObjectByName('hitos')?.children).toHaveLength(2)
    group.activar(false)
    expect(group.getObjectByName('hitos')?.visible).toBe(false)
    group.activar(true)
    expect(group.getObjectByName('hitos')?.visible).toBe(true)
  } finally { TextureLoader.prototype.load = load }
})
