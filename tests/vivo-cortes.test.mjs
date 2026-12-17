import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'

const vivo = (file) => new URL('../public/vivo/' + file, import.meta.url)
function glb(name) {
  const bytes = readFileSync(vivo(name + '.glb'))
  const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
  assert.ok(doc.extensionsRequired.includes('KHR_draco_mesh_compression'))
  assert.ok(doc.nodes.some((n) => n.name === 'camion'))
  assert.ok(doc.nodes.every((n) => !/^(pantalla_camion|p3_|rack_|rueda\d)/.test(n.name)))
  return doc
}

test('el corte inicial incluye consola y brazos animados dentro del presupuesto de recursos', () => {
  const cabina = glb('parada-cabina')
  assert.ok(cabina.nodes.some((n) => n.name === 'g63_pantalla'))
  assert.ok(!cabina.nodes.some((n) => n.name === 'g63_luz_calavera'))
  const brazos = glb('parada-brazos')
  assert.deepEqual(brazos.animations.map((a) => a.name).sort(), ['hector', 'manager'])
  assert.equal(brazos.nodes.filter((n) => n.mesh != null && n.skin != null).length, 2)
  const entrada = ['parada-cabina.glb', 'parada-brazos.glb', 'vivo.json',
    'suelo.webp', 'ancho.webp', 'faros.webp', 'arboles_der.webp', 'arboles_izq.webp']
  assert.ok(entrada.reduce((bytes, file) => bytes + statSync(vivo(file)).size, 0) <= 1_500_000)
})

test('la carga mantiene sus calcas y la carrocería contiene la trasera', () => {
  const carga = glb('parada-carga')
  assert.ok(carga.nodes.some((n) => n.name.startsWith('k3_dona')))
  assert.ok(carga.materials.some((m) => m.name === 'calcas_atlas' && m.alphaMode === 'MASK'))
  assert.ok(glb('parada-carroceria').nodes.some((n) => n.name === 'g63_luz_calavera'))
})
