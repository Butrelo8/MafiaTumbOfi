import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'

const vivo = (file) => new URL('../public/vivo/' + file, import.meta.url)
function glb(name) {
  const bytes = readFileSync(vivo(name + '.glb'))
  const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
  assert.ok(doc.extensionsRequired.includes('KHR_draco_mesh_compression'))
  assert.ok(doc.nodes.some((n) => n.name === 'camion'))
  assert.ok(doc.nodes.every((n) => !/^(pantalla_camion|p3_|rueda[01])/.test(n.name)))
  assert.equal(doc.nodes.filter((n) => /^rack_/.test(n.name)).length, name === 'parada-carga' ? 15 : 0)
  if (name !== 'parada-carga') assert.ok(doc.nodes.every((n) => !/^rueda[23]/.test(n.name)))
  return doc
}

test('el corte inicial incluye consola y brazos animados dentro del presupuesto de recursos', () => {
  const cabina = glb('parada-cabina')
  const piel = cabina.nodes.find((n) => n.name === 'g63_piel_blanca')
  const posicion = cabina.meshes[piel.mesh].primitives[0].attributes.POSITION
  assert.ok(cabina.accessors[posicion].min[1] < 0.55, 'el corte inicial incluye la parte baja de la cabina')
  assert.ok(cabina.nodes.some((n) => n.name === 'g63_pantalla'))
  assert.ok(!cabina.nodes.some((n) => n.name === 'g63_luz_calavera'))
  const brazos = glb('parada-brazos')
  // ticket 31: the four riders animate from the first frame; the arms stay at full detail and every rider adds a simplified `_cuerpo` mesh
  assert.deepEqual(brazos.animations.map((a) => a.name).sort(), ['alejandro', 'diego', 'hector', 'manager'])
  const mallas = brazos.nodes.filter((n) => n.mesh != null && n.skin != null).map((n) => n.name).sort()
  assert.deepEqual(mallas, ['alejandro_v5_cuerpo', 'diego_v5_cuerpo', 'hector_v5', 'hector_v5_cuerpo', 'manager_v5', 'manager_v5_cuerpo'])
  const entrada = ['parada-cabina.glb', 'parada-brazos.glb', 'vivo.json',
    'suelo.webp', 'ancho.webp', 'faros.webp', 'arboles_der.webp', 'arboles_izq.webp']
  assert.ok(entrada.reduce((bytes, file) => bytes + statSync(vivo(file)).size, 0) <= 1_900_000) // 1.5 MB before the opening silhouettes (ticket 31), +0.1 MB for the head and cap detail kept in them; the entry cap itself is 3 MB (scripts/medir-peso.mjs)
})

test('la carga mantiene sus calcas y la carrocería contiene la trasera', () => {
  const carga = glb('parada-carga')
  assert.ok(carga.nodes.some((n) => n.name.startsWith('k3_dona')))
  assert.ok(carga.materials.some((m) => m.name === 'calcas_atlas' && m.alphaMode === 'MASK'))
  assert.ok(glb('parada-carroceria').nodes.some((n) => n.name === 'g63_luz_calavera'))
})

test('la dona queda redonda, suave y en su posición original', () => {
  const carga = glb('parada-carga')
  const dona = carga.nodes.find((n) => n.name === 'k3_dona.004')
  assert.deepEqual(dona.translation, [1.7200000286102295, 2.1764628887176514, 1.0551999807357788])
  const donaPrimitiva = carga.meshes[dona.mesh].primitives[0]
  // finer since 2026-12-27, to give under the net's cords (scripts/vivo-carga.py), with their shade in its vertex colour
  assert.equal(carga.accessors[donaPrimitiva.indices].count / 3, 10240)
  assert.ok(donaPrimitiva.attributes.COLOR_0 !== undefined)
  const bounds = carga.accessors[donaPrimitiva.attributes.POSITION]
  for (const [axis, diameter] of [[0, 0.844], [1, 0.244], [2, 0.844]]) {
    assert.ok(Math.abs(bounds.max[axis] - bounds.min[axis] - diameter) < 0.012) // the dents
  }
  // the net goes over it, not round it: cords reach above its crest (y 2.298), over its footprint (to z 1.30)
  const red = carga.meshes[carga.nodes.find((n) => n.name === 'carga_red').mesh].primitives[0]
  assert.ok(carga.accessors[red.attributes.POSITION].max[2] > 1.29)
})

test('cada calca de la carga lleva coordenadas: sin ellas no se ve', () => {
  const carga = glb('parada-carga')
  const con = carga.nodes.filter((n) => /^k3_/.test(n.name)).flatMap((n) => carga.meshes[n.mesh].primitives
    .filter((p) => carga.materials[p.material].name === 'calcas_atlas').map((p) => [n.name, p.attributes.TEXCOORD_0 !== undefined]))
  // one of each of the seven, the two cases carrying two each; the second guitar case has none
  assert.deepEqual(con.sort(), ['k3_bolsa', 'k3_guitarra_a', 'k3_maleta_a', 'k3_maleta_b', 'k3_mochila'].map((n) => [n, true]))
})
