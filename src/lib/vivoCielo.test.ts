import { expect, test } from 'bun:test'
import { MeshBasicMaterial, Scene, ShaderLib } from 'three'
import { agx, agxInverso, aSrgb, CIELO, crearCielo, NIEBLA } from './vivoCielo'

test('the bloom path shows the same sky colours as the direct path', () => {
  for (const color of Object.values(CIELO)) {
    const visto = agx(agxInverso(color)).map((c) => aSrgb(c) * 255)
    visto.forEach((c, i) => expect(Math.abs(c - color[i])).toBeLessThan(1))
  }
})

test('fog is saturated before the far plane and the road wrap', () => {
  expect(NIEBLA.cerca).toBeGreaterThan(0)
  expect(NIEBLA.lejos).toBeLessThanOrEqual(260)
})

test('the treeline fog patch finds its hooks in the basic shader', () => {
  const sombra = { uniforms: {}, vertexShader: ShaderLib.basic.vertexShader, fragmentShader: ShaderLib.basic.fragmentShader }
  const material = crearCielo(new Scene()).fundir(new MeshBasicMaterial())
  material.onBeforeCompile(sombra as never, null as never)
  expect(sombra.vertexShader).toContain('vCielo = mvPosition.xyz')
  expect(sombra.fragmentShader).toContain('cielo(normalize(vCielo).y)')
  expect(sombra.fragmentShader).not.toContain('#include <fog_fragment>')
})
