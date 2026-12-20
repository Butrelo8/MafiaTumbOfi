import { expect, test } from 'bun:test'
import { InstancedMesh, Matrix4, MeshBasicMaterial, Texture, TextureLoader, Vector3 } from 'three'
import { roadside } from './vivoRoadside'

test('roadside chunks retain every original instance and bound each one', () => {
  const load = TextureLoader.prototype.load
  TextureLoader.prototype.load = () => new Texture()
  try {
    const group = roadside(), found = new Map<number, string[]>()
    const matrix = new Matrix4()
    for (const child of group.children) {
      if (!(child instanceof InstancedMesh)) continue
      const color = (child.material as MeshBasicMaterial).color.getHex()
      const points = found.get(color) ?? []
      child.computeBoundingSphere()
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, matrix)
        points.push(`${matrix.elements[12]},${-matrix.elements[14]}`)
        expect(child.boundingSphere!.containsPoint(new Vector3().setFromMatrixPosition(matrix))).toBe(true)
      }
      found.set(color, points)
    }
    const posts: string[] = [], fences: string[] = []
    for (let k = -1; k <= 2; k++) for (let i = 0; i < 64; i++) for (const side of [-1, 1]) {
      const y = k * 768 + i * 12
      if ((i + (side > 0 ? 3 : 0)) % 17 !== 0) posts.push(`${side > 0 ? 5.8 : -5.5},${y}`)
      if ((i + (side > 0 ? 7 : 2)) % 13 > 1) fences.push(`${side > 0 ? 12 : -13},${y}`)
    }
    const rounded = (a: string[]) => a.map((p) => p.replace('5.800000190734863', '5.8')).sort()
    expect(rounded(found.get(0xaaa69a)!)).toEqual(posts.sort())
    expect(rounded(found.get(0xe8c487)!)).toEqual(posts.sort())
    expect(rounded(found.get(0x665c4b)!)).toEqual(fences.sort())
    expect(group.children.filter((x) => x instanceof InstancedMesh).length).toBeGreaterThan(3)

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
