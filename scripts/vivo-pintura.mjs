// Repaints the G63 body (ticket 18) without a re-render. The material's factors change in the three GLBs that hold `web_carpaint`
// (JSON only: the Draco bytes, and with them the baked light's vertex order, stay). Of the bakes, only the cabin's `cabina/g63_carpaint`
// holds the paint's colour (a Combined pass without gloss: albedo x (1 - metallic) x light), so that entry is scaled by the ratio; the
// exterior's `warm/` and `oclu/` are light only and take the new colour in the page.
//   bun scripts/vivo-pintura.mjs <r> <g> <b> <metallic> <roughness> [public/vivo]     (linear colour)
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { decodificarHorno } from '../src/lib/vivoHorno.ts'

const [r, g, b, metal, rugoso] = process.argv.slice(2, 7).map(Number)
const dir = process.argv[7] ?? 'public/vivo'
if (![r, g, b, metal, rugoso].every(Number.isFinite)) throw new Error('usage: vivo-pintura.mjs <r> <g> <b> <metallic> <roughness> [dir]')

let antes
for (const nombre of ['escena', 'parada-cabina', 'parada-carroceria']) {
  const ruta = join(dir, `${nombre}.glb`), glb = readFileSync(ruta)
  const largo = glb.readUInt32LE(12), json = JSON.parse(glb.subarray(20, 20 + largo).toString())
  const pbr = json.materials.find((m) => m.name === 'web_carpaint').pbrMetallicRoughness
  const era = { color: pbr.baseColorFactor.slice(0, 3), metal: pbr.metallicFactor ?? 1 }
  if (antes && JSON.stringify(antes) !== JSON.stringify(era)) throw new Error(`${nombre}: its paint differs from the other GLBs'`)
  antes = era
  Object.assign(pbr, { baseColorFactor: [r, g, b, 1], metallicFactor: metal, roughnessFactor: rugoso })
  let texto = Buffer.from(JSON.stringify(json))
  texto = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 0x20)])
  const resto = glb.subarray(20 + largo)
  const cab = Buffer.from(glb.subarray(0, 20))
  cab.writeUInt32LE(20 + texto.length + resto.length, 8)
  cab.writeUInt32LE(texto.length, 12)
  writeFileSync(ruta, Buffer.concat([cab, texto, resto]))
  console.log(ruta, era.color, '->', [r, g, b])
}

const veces = [r, g, b].map((x, c) => (x * (1 - metal)) / (antes.color[c] * (1 - antes.metal)))
for (const t of ['d', 'p']) {
  const ruta = join(dir, `cabina-horno-${t}.bin`)
  const bytes = new Uint8Array(gunzipSync(readFileSync(ruta)))
  const lh = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true)
  const cab = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + lh)))
  const horno = decodificarHorno(bytes)
  const [lb, cb] = cab.bits
  const redondear = (x, q) => Math.min(255, Math.max(0, ((x + ((1 << q) >> 1)) >> q) << q))
  const trozos = []
  let p = 4 + lh
  for (const m of cab.mesh) {
    const ini = p
    for (let i = 0; i < m.n; i++) while (bytes[p++] & 0x80);
    const varint = bytes.subarray(ini, p)
    p += 3 * m.n
    if (m.k !== 'cabina/g63_carpaint') { trozos.push(bytes.subarray(ini, p)); continue }
    const rgb = horno.get(m.k).rgb.map((x, i) => x * veces[i % 3])
    const gain = rgb.reduce((a, x) => Math.max(a, x), 0)
    const plano = new Uint8Array(3 * m.n)
    for (let k = 0; k < m.n; k++) {
      const [vr, vg, vb] = [0, 1, 2].map((c) => Math.round((rgb[k * 3 + c] / gain) ** (1 / 2.2) * 255))
      const gq = redondear(vg, 8 - lb)
      plano[k] = gq; plano[m.n + k] = redondear(vr - gq + 128, 8 - cb); plano[2 * m.n + k] = redondear(vb - gq + 128, 8 - cb)
    }
    m.gain = gain
    trozos.push(varint, plano)
  }
  const cabeza = new TextEncoder().encode(JSON.stringify(cab))
  const salida = new Uint8Array(4 + cabeza.length + trozos.reduce((s, x) => s + x.length, 0))
  new DataView(salida.buffer).setUint32(0, cabeza.length, true)
  salida.set(cabeza, 4)
  let o = 4 + cabeza.length
  for (const x of trozos) { salida.set(x, o); o += x.length }
  writeFileSync(ruta, gzipSync(salida, { level: 9 }))
  console.log(ruta, 'cabina/g63_carpaint x', veces.map((v) => v.toFixed(2)).join(' '))
}
