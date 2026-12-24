import { expect, test } from 'bun:test'
import { Bone, BufferGeometry, Group, MeshStandardMaterial, ShaderLib, Skeleton, SkinnedMesh } from 'three'
import { bigoteSinBrillo } from './vivoBigote'

function jinete(nombre: string) {
  const malla = new SkinnedMesh(new BufferGeometry(), new MeshStandardMaterial())
  malla.skeleton = new Skeleton(['mixamorigNeck_3', 'mixamorigHead_3'].map((n) => Object.assign(new Bone(), { name: n })))
  malla.name = nombre
  return malla
}

test("only the driver's moustache loses direct specular, in the shader three ships", () => {
  const conductor = jinete('manager_v5'), otro = jinete('diego_v5')
  bigoteSinBrillo(new Group().add(conductor, otro), 'manager_v5')
  const { vertexShader, fragmentShader } = ShaderLib.standard
  const s = { vertexShader, fragmentShader, uniforms: {} as Record<string, unknown> }
  const m = conductor.material as MeshStandardMaterial
  m.onBeforeCompile(s as never, null as never)
  expect(s.uniforms.uACabeza).toBeDefined()
  expect(s.vertexShader).toContain('vAlto = (uACabeza')
  expect(s.fragmentShader).toContain('reflectedLight.directSpecular *=')
  expect(m.customProgramCacheKey()).toStartWith('bigote')
  expect((otro.material as MeshStandardMaterial).customProgramCacheKey()).not.toStartWith('bigote')
})
