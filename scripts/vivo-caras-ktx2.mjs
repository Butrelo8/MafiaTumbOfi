// bun scripts/vivo-caras-ktx2.mjs <basisu executable> [public/vivo]
// Repack only the cast's four opaque colour atlases. Keep the Draco and bake indices byte-identical.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [basisu, dir = 'public/vivo'] = process.argv.slice(2)
if (!basisu) throw new Error('Pass the path to the basisu executable')
const glb = readFileSync(join(dir, 'reparto.glb'))
const jsonEnd = 20 + glb.readUInt32LE(12)
const doc = JSON.parse(glb.subarray(20, jsonEnd))
const bin = glb.subarray(jsonEnd + 8)
const vistas = doc.bufferViews
const get = (v) => bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)
const targets = doc.materials.filter((m) => m.name.startsWith('tripo_material_'))
const basis = 'KHR_texture_basisu'
const webp = 'EXT_texture_webp'
if (targets.length !== 4 || targets.some((m) => m.alphaMode && m.alphaMode !== 'OPAQUE')) {
  throw new Error('Expected the four opaque cast atlases')
}

const tmp = mkdtempSync(join(tmpdir(), 'vivo-caras-'))
const reemplazos = new Map()
try {
  for (const m of targets) {
    const tex = doc.textures[m.pbrMetallicRoughness.baseColorTexture.index]
    const source = tex.extensions[webp].source
    const img = doc.images[source]
    const original = get(vistas[img.bufferView])
    const input = join(tmp, 'atlas.webp'), png = join(tmp, 'atlas.png'), out = join(tmp, 'atlas.ktx2')
    writeFileSync(input, original)
    execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', input, '-frames:v', '1', '-pix_fmt', 'rgb24', png])
    execFileSync(basisu, ['-ktx2', '-uastc', '-uastc_level', '3', '-uastc_rdo_l', '0.5', '-uastc_rdo_m',
      '-mipmap', '-mip_filter', 'box', '-no_alpha', '-file', png, '-output_file', out])
    const encoded = readFileSync(out)
    console.log(`${img.name}: ${original.length} WebP -> ${encoded.length} KTX2 bytes`)
    reemplazos.set(img.bufferView, encoded)
    img.mimeType = 'image/ktx2'
    delete tex.extensions[webp]
    tex.extensions[basis] = { source }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
doc.extensionsUsed.push(basis)
doc.extensionsRequired.push(basis)

const pad = (n) => (4 - n % 4) % 4
let offset = 0
const data = vistas.flatMap((v, i) => {
  const bytes = reemplazos.get(i) ?? get(v)
  v.byteOffset = offset
  v.byteLength = bytes.length
  const padding = pad(bytes.length)
  offset += bytes.length + padding
  return [bytes, Buffer.alloc(padding)]
})
doc.buffers[0].byteLength = offset
const json = Buffer.from(JSON.stringify(doc))
const jsonPad = Buffer.alloc(pad(json.length), 0x20)
const header = Buffer.from(glb.subarray(0, 20))
header.writeUInt32LE(header.length + json.length + jsonPad.length + 8 + offset, 8)
header.writeUInt32LE(json.length + jsonPad.length, 12)
const binHeader = Buffer.from(glb.subarray(jsonEnd, jsonEnd + 8))
binHeader.writeUInt32LE(offset, 0)
const result = Buffer.concat([header, json, jsonPad, binHeader, ...data])
writeFileSync(join(dir, 'reparto-ktx2.glb'), result)
console.log(`reparto: ${glb.length} WebP -> ${result.length} KTX2 bytes`)
