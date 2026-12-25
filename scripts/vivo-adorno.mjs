// The hood ornament: the letters of scripts/vivo-adorno.py on a bolted black plinth fitted to the hood's own heights, with a soft
// contact shadow. Writes the arrays and injerto.json next to the letters; splice into the shipped cut AND its source, so a new cut
// keeps the ornament (also after blender/vivo_g63_montar.py, which only brings the old flat letters):
//   GT=<gltf-transform deps dir> bun scripts/vivo-adorno.mjs <dir of letras.*>
//   GT=... bun scripts/vivo-injertar-malla.mjs <dir> public/vivo/parada-carroceria.glb public/vivo/escena.glb
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [DIR] = process.argv.slice(2)
const VIVO = join(import.meta.dirname, '../public/vivo')
const req = createRequire(join(process.env.GT ?? '.', 'node_modules', 'x.js'))
const { NodeIO } = req('@gltf-transform/core'), { ALL_EXTENSIONS } = req('@gltf-transform/extensions'), draco3d = req('draco3dgltf')
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() })

// the hood under the ornament; `origen` is the emblem node, whose coordinates the spliced arrays are in
const tris = []
let origen
for (const f of ['parada-carroceria', 'parada-cabina']) {
  for (const n of (await io.read(join(VIVO, f + '.glb'))).getRoot().listNodes()) {
    if (n.getName() === 'pp_emblema.005') origen = n.getWorldTranslation()
    if (/emblema/.test(n.getName())) continue
    for (const p of n.getMesh()?.listPrimitives() ?? []) {
      const v = p.getAttribute('POSITION'), I = p.getIndices()?.getArray(), M = n.getWorldMatrix(), e = [0, 0, 0]
      const W = Array.from({ length: v.getCount() }, (_, i) => { v.getElement(i, e); return [0, 1, 2].map((k) => M[k] * e[0] + M[4 + k] * e[1] + M[8 + k] * e[2] + M[12 + k]) })
      for (let t = 0; t < (I ? I.length : v.getCount()); t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => W[I ? I[t + k] : t + k])
        if (Math.max(a[0], b[0], c[0]) < 1.4 || Math.min(a[0], b[0], c[0]) > 2.05 || Math.max(a[2], b[2], c[2]) < -2.78 || Math.min(a[2], b[2], c[2]) > -2.4 || Math.max(a[1], b[1], c[1]) < 0.8) continue
        tris.push([a, b, c])
      }
    }
  }
}
function capo(x, z) {
  let y = -1e9
  for (const [a, b, c] of tris) {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
    if (Math.abs(d) < 1e-12) continue
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, w = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d
    if (u >= -1e-6 && w >= -1e-6 && u + w <= 1.000001) y = Math.max(y, u * a[1] + w * b[1] + (1 - u - w) * c[1])
  }
  if (y < 0) throw new Error(`no hood under ${x} ${z}`)
  return y
}

const CX = 1.72, CZ = -2.636 // the truck's centre line; the middle of the factory badge (a 5.6 cm disc), which the plinth covers
const w = 0.215, d = 0.072, t = 0.012, c = 0.003 // plinth: width, depth, height over the hood, chamfer
const FONDO = 0.0253 // the letters' depth
const PERNO = { x: 0.066, z: -0.023, r: 0.005, h: 0.004 } // in front of the letters

const resta = (a, b) => a.map((v, k) => v - b[k])
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l) }
/** Flat-shaded triangles, wound so their normal leaves `dentro`. */
function solido() {
  const P = [], N = []
  const tri = (a, b, c, dentro) => {
    let n = cruz(resta(b, a), resta(c, a))
    if (Math.hypot(...n) < 1e-10) return
    const m = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3 - dentro[k])
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) { [b, c] = [c, b]; n = n.map((v) => -v) }
    for (const p of [a, b, c]) { P.push(p); N.push(unit(n)) }
  }
  return { P, N, tri, cara: (a, b, c, d, dentro) => { tri(a, b, c, dentro); tri(a, c, d, dentro) } }
}

const x0 = CX - w / 2, x1 = CX + w / 2, z0 = CZ - d / 2, z1 = CZ + d / 2
// the plinth's top follows the hood's fore-and-aft slope: a least-squares line through the heights under it
const muestras = []
for (let i = 0; i <= 12; i++) for (let j = 0; j <= 16; j++) { const x = x0 + w * i / 12, z = z0 + d * j / 16; muestras.push([z - CZ, capo(x, z)]) }
const mz = muestras.reduce((s, m) => s + m[0], 0) / muestras.length, my = muestras.reduce((s, m) => s + m[1], 0) / muestras.length
const k = muestras.reduce((s, m) => s + (m[0] - mz) * (m[1] - my), 0) / muestras.reduce((s, m) => s + (m[0] - mz) ** 2, 0)
const base = Math.max(...muestras.map(([dz, y]) => y - k * dz))
const arriba = (z) => base + k * (z - CZ) + t

const peana = solido(), dentro = [CX, arriba(CZ) - t / 2, CZ]
// perimeter, counter-clockwise, subdivided so the bottom edge hugs the hood
const lado = (a, b, n) => Array.from({ length: n }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n])
const borde = (X0, X1, Z0, Z1) => [...lado([X0, Z0], [X1, Z0], 12), ...lado([X1, Z0], [X1, Z1], 8), ...lado([X1, Z1], [X0, Z1], 12), ...lado([X0, Z1], [X0, Z0], 8)]
const fuera = borde(x0, x1, z0, z1), chaflan = borde(x0 + c, x1 - c, z0 + c, z1 - c)
for (let i = 0; i < fuera.length; i++) {
  const j = (i + 1) % fuera.length, [ax, az] = fuera[i], [bx, bz] = fuera[j], [cx, cz] = chaflan[i], [ex, ez] = chaflan[j]
  peana.cara([ax, capo(ax, az) - 0.0015, az], [bx, capo(bx, bz) - 0.0015, bz], [bx, arriba(bz) - c, bz], [ax, arriba(az) - c, az], dentro)
  peana.cara([ax, arriba(az) - c, az], [bx, arriba(bz) - c, bz], [ex, arriba(ez), ez], [cx, arriba(cz), cz], dentro)
}
peana.cara([x0 + c, arriba(z0 + c), z0 + c], [x1 - c, arriba(z0 + c), z0 + c], [x1 - c, arriba(z1 - c), z1 - c], [x0 + c, arriba(z1 - c), z1 - c], dentro)

const pernos = solido()
for (const s of [-1, 1]) {
  const px = CX + s * PERNO.x, pz = CZ + PERNO.z, y0 = arriba(pz) - 0.003, y1 = arriba(pz) + PERNO.h, centro = [px, (y0 + y1) / 2, pz]
  const aro = (r, y) => Array.from({ length: 6 }, (_, i) => [px + r * Math.cos(i * Math.PI / 3), y, pz + r * Math.sin(i * Math.PI / 3)])
  const bajo = aro(PERNO.r, y0), hombro = aro(PERNO.r, y1 - 0.0015), tapa = aro(PERNO.r - 0.0015, y1)
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6
    pernos.cara(bajo[i], bajo[j], hombro[j], hombro[i], centro)
    pernos.cara(hombro[i], hombro[j], tapa[j], tapa[i], centro)
    pernos.tri([px, y1, pz], tapa[i], tapa[j], centro)
  }
}

// contact shadow: a soft dark apron on the paint, fading out 3.5 cm from the plinth
const e = 0.035, nx = 36, nz = 22, sombra = { P: [], N: [], C: [], I: [] }
for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
  const x = x0 - e + (w + 2 * e) * i / nx, z = z0 - e + (d + 2 * e) * j / nz
  const lejos = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)), u = Math.max(0, 1 - lejos / e)
  sombra.P.push([x, capo(x, z) + 0.0012, z]); sombra.N.push([0, 1, 0]); sombra.C.push([0, 0, 0, 0.55 * u * u])
}
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; sombra.I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) }

// the letters: upright, lowest foot on the plinth's lower (front) side under them, so every foot shows from ahead
const lee = (f, T) => { const b = readFileSync(join(DIR, f)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const lp = lee('letras.POSITION.f32', Float32Array), ln = lee('letras.NORMAL.f32', Float32Array), pie = arriba(CZ - FONDO / 2) - 0.0006
const letras = { P: Array.from({ length: lp.length / 3 }, (_, i) => [CX + lp[3 * i], pie + lp[3 * i + 1], CZ + lp[3 * i + 2]]), I: lee('letras.idx.u32', Uint32Array) }
// the front face is lit as if slightly crowned, -3 deg at the feet to 15 at the top (more turns the tops pink): a flat one
// mirrors only the dark ground and reads olive
const alto = Math.max(...letras.P.map((p) => p[1])) - pie
letras.N = Array.from({ length: ln.length / 3 }, (_, i) => {
  if (ln[3 * i + 2] > -0.99) return [ln[3 * i], ln[3 * i + 1], ln[3 * i + 2]]
  const a = (-3 + 18 * lp[3 * i + 1] / alto) * Math.PI / 180
  return [0, Math.sin(a), -Math.cos(a)]
})

const escribir = (nombre, m) => {
  const bin = (sufijo, a) => writeFileSync(join(DIR, `${nombre}.${sufijo}`), Buffer.from(a.buffer))
  bin('POSITION.f32', Float32Array.from(m.P.flatMap((p) => resta(p, origen))))
  bin('NORMAL.f32', Float32Array.from(m.N.flat()))
  bin('idx.u32', Uint32Array.from(m.I ?? m.P.map((_, i) => i)))
  if (m.C) bin('COLOR_0.f32', Float32Array.from(m.C.flat()))
}
escribir('adorno', letras); escribir('peana', peana); escribir('pernos', pernos); escribir('sombra', sombra)
const nodo = 'pp_emblema.005', metal = (color, m, r) => ({ pbrMetallicRoughness: { baseColorFactor: color, metallicFactor: m, roughnessFactor: r } })
writeFileSync(join(DIR, 'injerto.json'), JSON.stringify({ partes: [
  { nodo, material: 'pp_oro_marca', datos: 'adorno' },
  { nodo, datos: 'peana', nuevo: { name: 'pp_peana', ...metal([0.012, 0.012, 0.013, 1], 0, 0.25) } },
  { nodo, datos: 'pernos', nuevo: { name: 'pp_perno', ...metal([0.8, 0.8, 0.82, 1], 1, 0.2) } },
  { nodo, datos: 'sombra', nuevo: { name: 'pp_sombra', alphaMode: 'BLEND', extensions: { KHR_materials_unlit: {} }, ...metal([1, 1, 1, 1], 0, 1) } },
] }))
console.log('plinth top at centre', arriba(CZ).toFixed(4), 'hood there', capo(CX, CZ).toFixed(4), 'letters', pie.toFixed(4), '-', (pie + alto).toFixed(4))
