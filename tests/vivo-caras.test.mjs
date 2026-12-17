import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

function abrir(nombre) {
  const glb = readFileSync(new URL(`../public/vivo/${nombre}.glb`, import.meta.url))
  const fin = 20 + glb.readUInt32LE(12)
  const doc = JSON.parse(glb.subarray(20, fin))
  const bytes = ({ byteOffset = 0, byteLength }) => glb.subarray(fin + 8 + byteOffset, fin + 8 + byteOffset + byteLength)
  return { doc, bytes }
}

test('el GLB KTX2 sólo sustituye las cuatro texturas de color del reparto', () => {
  const webp = abrir('reparto')
  const ktx2 = abrir('reparto-ktx2')
  const basis = 'KHR_texture_basisu'
  const reemplazos = new Set()
  assert.ok(ktx2.doc.extensionsUsed.includes(basis))
  assert.ok(ktx2.doc.extensionsRequired.includes(basis))

  for (const m of webp.doc.materials.filter((m) => m.name.startsWith('tripo_material_'))) {
    const i = m.pbrMetallicRoughness.baseColorTexture.index
    const { source } = webp.doc.textures[i].extensions.EXT_texture_webp
    assert.deepEqual(ktx2.doc.textures[i].extensions, { [basis]: { source } })
    const original = webp.doc.images[source]
    assert.deepEqual(ktx2.doc.images[source], { ...original, mimeType: 'image/ktx2' })
    reemplazos.add(original.bufferView)
    const bytes = ktx2.bytes(ktx2.doc.bufferViews[original.bufferView])
    assert.equal(bytes.subarray(0, 12).toString('hex'), 'ab4b5458203230bb0d0a1a0a')
    assert.deepEqual([bytes.readUInt32LE(20), bytes.readUInt32LE(24), bytes.readUInt32LE(40)], [512, 512, 10])
    ktx2.doc.textures[i] = webp.doc.textures[i]
    ktx2.doc.images[source] = original
  }
  assert.equal(reemplazos.size, 4)
  for (const [i, vista] of webp.doc.bufferViews.entries()) {
    if (!reemplazos.has(i)) assert.ok(webp.bytes(vista).equals(ktx2.bytes(ktx2.doc.bufferViews[i])), `bufferView ${i}`)
  }
  ktx2.doc.bufferViews = webp.doc.bufferViews
  ktx2.doc.buffers = webp.doc.buffers
  ktx2.doc.extensionsUsed = ktx2.doc.extensionsUsed.filter((n) => n !== basis)
  ktx2.doc.extensionsRequired = ktx2.doc.extensionsRequired.filter((n) => n !== basis)
  assert.deepEqual(ktx2.doc, webp.doc)
})
