import { expect, test } from 'bun:test'
import { BufferAttribute, BufferGeometry, MeshStandardMaterial, ShaderLib } from 'three'
import { apagarColor, colorSoloDesdeFuera } from './vivoColor'

test('only the picked pieces go black, whole, and keep their alpha', () => {
  // two separate triangles: a tail lamp up high and a bumper slot low at the back
  const g = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array([1, 0.75, 1.6, 1.1, 0.75, 1.6, 1, 0.8, 1.6, 1, 0.59, 1.7, 1.1, 0.59, 1.7, 1, 0.61, 1.72]), 3))
    .setAttribute('color', new BufferAttribute(new Float32Array(24).fill(1), 4))
    .setIndex([0, 1, 2, 3, 4, 5])
  apagarColor(g, ({ hi, lo }) => lo[2] > 1.65 && hi[1] < 0.65)
  const rgba = (i: number) => [0, 1, 2, 3].map((k) => g.attributes.color.getComponent(i, k))
  expect([0, 1, 2].map(rgba)).toEqual(Array(3).fill([1, 1, 1, 1]))
  expect([3, 4, 5].map(rgba)).toEqual(Array(3).fill([0, 0, 0, 1]))
})

test('the cabin colour hangs from a uniform, in the shader three ships', () => {
  const m = new MeshStandardMaterial({ vertexColors: true }), u = { value: 0 }
  colorSoloDesdeFuera([m], u)
  const { vertexShader, fragmentShader } = ShaderLib.standard
  const s = { vertexShader, fragmentShader, uniforms: {} as Record<string, unknown> }
  m.onBeforeCompile(s as never, null as never)
  expect(s.uniforms.uColorFuera).toBe(u)
  expect(s.vertexShader).toContain('vColor.rgb *= uColorFuera')
  expect(m.customProgramCacheKey()).toStartWith('fuera')
})
