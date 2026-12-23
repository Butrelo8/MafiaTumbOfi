// Puts the riders' textures into the cast files, leaving every other byte of them as it was (no re-Draco: the baked light is keyed to the
// exact vertices).
//   GT=<dir with sharp> bun scripts/vivo-banda-empaquetar.mjs <basisu executable> <maps dir> [public/vivo]
// <maps dir>: <rider>-{color,normal,orm,movil}.png, 2048, from blender/vivo_banda/texturas.py.
//   reparto.glb             phones: the pre-shaded colour at MOVIL px, WebP. The cast is drawn unlit there, so no other map.
//   reparto-escritorio.glb  desktop when KTX2 fails: colour 2048, normal and occlusion-roughness 512, WebP
//   reparto-ktx2.glb        desktop: colour 2048, normal and occlusion-roughness 512, Basis (1024 looks the same on the page and adds 3 MB)
//   parada-brazos.glb       the opening's arms and bodies, which both load: the pre-shaded colour at BRAZOS px (the entry budget)
// reparto.glb is also where the other two desktop files take their geometry from. vivo-cortar.mjs copies its atlases into
// parada-brazos.glb at full size: run this again after it.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const sharp = createRequire(join(process.env.GT ?? '.', 'node_modules', 'x.js'))('sharp')
const [basisu, mapas, dir = 'public/vivo'] = process.argv.slice(2)
if (!basisu || !mapas) throw new Error('usage: vivo-banda-empaquetar.mjs <basisu> <maps dir> [public/vivo]')
const MOVIL = Number(process.env.MOVIL ?? 1024)
const BRAZOS = Number(process.env.BRAZOS ?? 512)
const RELIEVE = Number(process.env.RELIEVE ?? 512) // side of the desktop normal and occlusion-roughness maps
const RIGS = { tripo_material_06f9ab9f: 'alejandro', tripo_material_0bb1d129: 'diego', tripo_material_9f49df00: 'hector', tripo_material_581aaecb: 'manager' }
const quien = (m) => RIGS[m.name?.slice(0, 23)]

const pad = (n) => (4 - n % 4) % 4
function abrir(nombre) {
  const glb = readFileSync(join(dir, nombre))
  const fin = 20 + glb.readUInt32LE(12)
  const doc = JSON.parse(glb.subarray(20, fin)), bin = glb.subarray(fin + 8)
  const vistas = doc.bufferViews.map((v) => bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength))
  return { doc, vistas }
}

function guardar({ doc, vistas }, nombre) {
  let off = 0
  const datos = vistas.flatMap((bytes, i) => {
    doc.bufferViews[i].byteOffset = off
    doc.bufferViews[i].byteLength = bytes.length
    off += bytes.length + pad(bytes.length)
    return [bytes, Buffer.alloc(pad(bytes.length))]
  })
  doc.buffers[0].byteLength = off
  const json = Buffer.from(JSON.stringify(doc)), relleno = Buffer.alloc(pad(json.length), 0x20)
  const cab = Buffer.alloc(20), cabBin = Buffer.alloc(8)
  cab.write('glTF'); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(20 + json.length + relleno.length + 8 + off, 8)
  cab.writeUInt32LE(json.length + relleno.length, 12); cab.write('JSON', 16)
  cabBin.writeUInt32LE(off, 0); cabBin.write('BIN\0', 4)
  const salida = Buffer.concat([cab, json, relleno, cabBin, ...datos])
  writeFileSync(join(dir, nombre), salida)
  console.log(nombre, salida.length, 'bytes')
}

const EXT = { 'image/webp': 'EXT_texture_webp', 'image/ktx2': 'KHR_texture_basisu' }
/** Points `textura` at `bytes`, in its own image and buffer view. */
function cambiar(g, textura, bytes, mime) {
  const t = g.doc.textures[textura]
  const fuente = t.source ?? Object.values(t.extensions)[0].source
  const img = g.doc.images[fuente]
  g.vistas[img.bufferView] = bytes
  img.mimeType = mime
  delete t.source
  t.extensions = { [EXT[mime]]: { source: fuente } }
}
function agregar(g, bytes, mime, nombre, sampler) {
  g.doc.bufferViews.push({ buffer: 0 })
  g.vistas.push(bytes)
  g.doc.images.push({ name: nombre, mimeType: mime, bufferView: g.vistas.length - 1 })
  g.doc.textures.push({ sampler, extensions: { [EXT[mime]]: { source: g.doc.images.length - 1 } } })
  return g.doc.textures.length - 1
}

const tmp = mkdtempSync(join(tmpdir(), 'vivo-banda-'))
const lado = (q, cual, px) => sharp(join(mapas, `${q}-${cual}.png`)).resize(px, px, { kernel: 'lanczos3' }).removeAlpha()
const webp = (q, cual, px, op) => lado(q, cual, px).webp({ effort: 6, ...op }).toBuffer()
async function ktx(q, cual, px, extra) {
  const png = join(tmp, 'a.png'), out = join(tmp, 'a.ktx2')
  await lado(q, cual, px).png().toFile(png)
  execFileSync(basisu, ['-ktx2', '-mipmap', '-mip_filter', 'box', '-no_alpha', ...extra, '-file', png, '-output_file', out], { stdio: ['ignore', 'ignore', 'inherit'] })
  return readFileSync(out)
}
const COLOR = { quality: 86, smartSubsample: true }, DATOS = { nearLossless: true, quality: 60 }
// Basis: flat toon colour and roughness stay clean in ETC1S (mean error 1.0 and 2.6 of 255) at a sixth of UASTC's bytes; normals need UASTC
const ETC1S = ['-q', '255', '-comp_level', '2'], UASTC = ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', '2.0', '-uastc_rdo_m', '-normal_map']

try {
  // phones and the opening: colour only
  for (const [nombre, px, op] of [['reparto.glb', MOVIL, COLOR], ['parada-brazos.glb', BRAZOS, { ...COLOR, quality: 75 }]]) {
    const g = abrir(nombre)
    for (const m of g.doc.materials) if (quien(m)) cambiar(g, m.pbrMetallicRoughness.baseColorTexture.index, await webp(quien(m), 'movil', px, op), 'image/webp')
    guardar(g, nombre)
  }
  for (const [nombre, mime] of [['reparto-escritorio.glb', 'image/webp'], ['reparto-ktx2.glb', 'image/ktx2']]) {
    const g = abrir('reparto.glb'), basis = mime === 'image/ktx2'
    let n = 0
    for (const m of g.doc.materials) {
      const q = quien(m)
      if (!q) continue
      const color = m.pbrMetallicRoughness.baseColorTexture.index, sampler = g.doc.textures[color].sampler
      cambiar(g, color, basis ? await ktx(q, 'color', 2048, ETC1S) : await webp(q, 'color', 2048, COLOR), mime)
      const normal = basis ? await ktx(q, 'normal', RELIEVE, UASTC) : await webp(q, 'normal', RELIEVE, DATOS)
      const orm = basis ? await ktx(q, 'orm', RELIEVE, [...ETC1S, '-linear']) : await webp(q, 'orm', RELIEVE, DATOS)
      console.log(q, mime, 'normal', normal.length, 'orm', orm.length)
      m.normalTexture = { index: agregar(g, normal, mime, `${q}-normal`, sampler) }
      const i = agregar(g, orm, mime, `${q}-orm`, sampler)
      m.occlusionTexture = { index: i }
      Object.assign(m.pbrMetallicRoughness, { metallicRoughnessTexture: { index: i }, roughnessFactor: 1, metallicFactor: 0 })
      n++
    }
    if (n !== 4) throw new Error(`${nombre}: ${n} rider materials, expected 4`)
    for (const k of ['extensionsUsed', 'extensionsRequired']) g.doc[k] = [...new Set([...(g.doc[k] ?? []), EXT[mime]])]
    guardar(g, nombre)
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
