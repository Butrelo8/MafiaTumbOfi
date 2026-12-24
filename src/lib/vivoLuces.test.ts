import { expect, test } from 'bun:test'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, ShaderChunk, ShaderLib } from 'three'
import { apagarCabinaEnCarga } from './vivoLuces'

const malla = (nombre: string, material: MeshStandardMaterial) => Object.assign(new Mesh(new BoxGeometry(), material), { name: nombre })

test('the roof load, merged or not, drops the cab lamps, and keeps what its shader already did', () => {
  const caja = new MeshStandardMaterial({ name: 'maleta' }), barras = new MeshStandardMaterial(), rueda = new MeshStandardMaterial({ name: 'web_goma' })
  caja.onBeforeCompile = (s) => { s.fragmentShader += '// antes' }
  // the rack's bars end up in a merged, unnamed mesh; the wheels stay under their own turning nodes
  const giro = Object.assign(new Group(), { name: 'giro_2' }).add(malla('', rueda))
  apagarCabinaEnCarga(new Group().add(malla('k3_maleta_a', caja), malla('', barras), giro))
  const compilar = (m: MeshStandardMaterial) => {
    const s = { fragmentShader: ShaderLib.standard.fragmentShader, vertexShader: '', uniforms: {} }
    m.onBeforeCompile(s as never, null as never)
    return s.fragmentShader
  }
  expect(ShaderLib.standard.fragmentShader).toContain('#include <lights_fragment_begin>')
  expect(compilar(caja)).toContain('pointLight.distance < 3.0 ) directLight.color = vec3( 0.0 )')
  expect(compilar(caja)).toContain('// antes')
  expect(compilar(caja)).not.toContain('#include <lights_fragment_begin>')
  expect(compilar(barras)).toContain('pointLight.distance < 3.0')
  expect(compilar(rueda)).toContain('#include <lights_fragment_begin>')
  expect(ShaderChunk.lights_fragment_begin).not.toContain('pointLight.distance < 3.0') // three's own chunk is left alone
})
