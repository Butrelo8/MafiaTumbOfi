import { expect, test } from 'bun:test'
import { MeshBasicMaterial, MeshStandardMaterial, Scene, ShaderLib } from 'three'
import { agx, agxInverso, aSrgb, CIELO, crearCielo, NIEBLA, reflejarEnVidrio } from './vivoCielo'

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

test('the pane patch keeps the earlier patch of its material and finds its hooks', () => {
  const material = new MeshStandardMaterial()
  material.onBeforeCompile = (s) => { s.fragmentShader = '// antes\n' + s.fragmentShader }
  material.customProgramCacheKey = () => 'cabina'
  reflejarEnVidrio(material)
  const sombra = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }
  material.onBeforeCompile(sombra as never, null as never)
  expect(sombra.fragmentShader).toStartWith('// antes')
  expect(sombra.vertexShader).toContain('vAtrasN = inverseTransformDirection(transformedNormal, viewMatrix);')
  expect(sombra.fragmentShader).toContain('outgoingLight = mix(outgoingLight, quieto, atras);\n')
  // only the upper back of the truck opens up: the same material draws the side panes, and slivers down by the plate
  expect(sombra.fragmentShader).toContain('diffuseColor.a = mix(diffuseColor.a, 0.40, atras * step(1.5, vAtrasP.z) * step(0.9, vAtrasP.y));\n#include <opaque_fragment>')
  expect(material.customProgramCacheKey()).toBe('atrascabina')
  expect(sombra.fragmentShader).toContain('if (cameraPosition.z > 1.8 && (parabrisas || lejano)) discard;')
})
