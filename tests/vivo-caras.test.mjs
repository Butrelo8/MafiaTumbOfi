import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'

function abrir(nombre) {
  const glb = readFileSync(new URL(`../public/vivo/${nombre}.glb`, import.meta.url))
  const fin = 20 + glb.readUInt32LE(12)
  const doc = JSON.parse(glb.subarray(20, fin))
  const bytes = ({ byteOffset = 0, byteLength }) => glb.subarray(fin + 8 + byteOffset, fin + 8 + byteOffset + byteLength)
  const riders = doc.materials.filter((m) => m.name.startsWith('tripo_material_'))
  /** Bytes and pixel size of texture `i` (KTX2 or WebP header). */
  const textura = (i) => {
    const t = doc.textures[i]
    const img = doc.images[Object.values(t.extensions)[0].source]
    const b = bytes(doc.bufferViews[img.bufferView])
    if (img.mimeType === 'image/ktx2') return { mime: img.mimeType, lado: b.readUInt32LE(20), mips: b.readUInt32LE(40) }
    const tipo = b.toString('ascii', 12, 16) // VP8, VP8L or VP8X
    const lado = tipo === 'VP8 ' ? b.readUInt16LE(26) & 0x3fff : tipo === 'VP8L' ? (b.readUInt32LE(21) & 0x3fff) + 1 : b.readUIntLE(24, 3) + 1
    return { mime: img.mimeType, lado }
  }
  return { doc, bytes, riders, textura }
}

const color = (m) => m.pbrMetallicRoughness.baseColorTexture.index
const geometria = ({ doc, bytes }) => doc.meshes.flatMap((m) => m.primitives.map((p) => bytes(doc.bufferViews[p.extensions.KHR_draco_mesh_compression.bufferView]).toString('base64')))

test('el reparto del teléfono lleva sólo color, a 1024', () => {
  const movil = abrir('reparto')
  assert.equal(movil.riders.length, 4)
  for (const m of movil.riders) {
    assert.equal(movil.textura(color(m)).lado, 1024)
    assert.equal(m.normalTexture, undefined)
    assert.equal(m.pbrMetallicRoughness.metallicRoughnessTexture, undefined)
  }
})

for (const [nombre, mime] of [['reparto-ktx2', 'image/ktx2'], ['reparto-escritorio', 'image/webp']]) {
  test(`${nombre}: color 2048, normal y rugosidad, sobre la misma geometría`, () => {
    const g = abrir(nombre)
    assert.equal(g.riders.length, 4)
    for (const m of g.riders) {
      for (const [i, lado] of [[color(m), 2048], [m.normalTexture.index, 512], [m.pbrMetallicRoughness.metallicRoughnessTexture.index, 512]]) {
        const t = g.textura(i)
        assert.deepEqual([t.mime, t.lado], [mime, lado])
        if (t.mips !== undefined) assert.equal(t.mips, Math.log2(lado) + 1)
      }
      assert.equal(m.occlusionTexture.index, m.pbrMetallicRoughness.metallicRoughnessTexture.index)
    }
    assert.deepEqual(geometria(g), geometria(abrir('reparto')))
  })
}

test('los cuerpos de apertura caben en el presupuesto de entrada', () => {
  assert.ok(statSync(new URL('../public/vivo/parada-brazos.glb', import.meta.url)).size < 990_000)
})
