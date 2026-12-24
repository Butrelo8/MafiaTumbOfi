import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'

/** The page's own Draco decoder. */
async function decodificador() {
  const mod = { exports: {} }
  const js = readFileSync(new URL('../public/vivo/draco/draco_decoder.js', import.meta.url)).toString()
  new Function('module', 'exports', 'require', '__dirname', js)(mod, mod.exports, createRequire(import.meta.url), '.')
  return mod.exports()
}

/** Per rider: the mean angle, in degrees, between the normals at the two ends of every edge of the head. */
function rugosidadCabezas(draco, { doc, bytes }) {
  return doc.meshes.flatMap((m) => m.primitives).filter((p) => doc.materials[p.material].name.startsWith('tripo_material_')).map((p) => {
    const ext = p.extensions.KHR_draco_mesh_compression, datos = new Int8Array(bytes(doc.bufferViews[ext.bufferView]))
    const d = new draco.Decoder(), buf = new draco.DecoderBuffer(), g = new draco.Mesh()
    buf.Init(datos, datos.length)
    assert.ok(d.DecodeBufferToMesh(buf, g).ok())
    const leer = (semantica) => {
      const a = new draco.DracoFloat32Array()
      d.GetAttributeFloatForAllPoints(g, d.GetAttributeByUniqueId(g, ext.attributes[semantica]), a)
      return Float32Array.from({ length: a.size() }, (_, i) => a.GetValue(i))
    }
    const pos = leer('POSITION'), nor = leer('NORMAL'), cara = new draco.DracoInt32Array()
    let alto = -Infinity
    for (let i = 1; i < pos.length; i += 3) alto = Math.max(alto, pos[i])
    let suma = 0, n = 0
    for (let f = 0; f < g.num_faces(); f++) {
      d.GetFaceFromMesh(g, f, cara)
      const t = [0, 1, 2].map((k) => cara.GetValue(k))
      if (t.some((v) => pos[v * 3 + 1] < alto - 0.33)) continue
      for (let e = 0; e < 3; e++) {
        const a = t[e] * 3, b = t[(e + 1) % 3] * 3
        const cos = (nor[a] * nor[b] + nor[a + 1] * nor[b + 1] + nor[a + 2] * nor[b + 2]) / Math.hypot(nor[a], nor[a + 1], nor[a + 2]) / Math.hypot(nor[b], nor[b + 1], nor[b + 2])
        suma += (Math.acos(Math.min(1, cos)) * 180) / Math.PI
        n++
      }
    }
    return suma / n
  })
}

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
  test(`${nombre}: color 2048, normal y rugosidad`, () => {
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
  })
}

// the desktop files have their own normals (scripts/vivo-caras-normales.mjs), so they no longer share the phone file's bytes
test('los dos archivos de escritorio llevan la misma geometría', () => {
  assert.deepEqual(geometria(abrir('reparto-ktx2')), geometria(abrir('reparto-escritorio')))
})

// director 2026-12-24: patches on cheeks and foreheads and bright grit at the eyelids, from the generated mesh's rippled normals
test('escritorio: las cabezas no llevan las normales rizadas de la malla generada', async () => {
  const draco = await decodificador()
  const movil = rugosidadCabezas(draco, abrir('reparto')), escritorio = rugosidadCabezas(draco, abrir('reparto-ktx2'))
  escritorio.forEach((r, i) => assert.ok(r < movil[i] * 0.95, `rider ${i}: ${r.toFixed(2)} degrees against ${movil[i].toFixed(2)} as generated`))
})

test('los cuerpos de apertura caben en el presupuesto de entrada', () => {
  assert.ok(statSync(new URL('../public/vivo/parada-brazos.glb', import.meta.url)).size < 990_000)
})
