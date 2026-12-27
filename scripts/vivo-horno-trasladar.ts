// Carries the net's and straps' baked light onto rebuilt meshes: each new vertex takes the light of the nearest old vertex facing the same way
// (unbaked old vertices give the mesh's rest colour, as the page draws them). Not a rebake. A mesh whose geometry did not change keeps its
// light as it is. A net cord that now runs where no cord ran takes the mean light of the lit half of the old cords facing the same way on
// the back of the net (the shadowed half sits under the load, which these do not).
// <old.glb> and <horno.bin> are a pair with an approved bake (for the netted donut: git show 7e575f8:public/vivo/...), so light that
// did not have to move stays as approved.
//   bun scripts/vivo-horno-trasladar.ts <old.glb> <new.glb> <horno.bin> <out.bin>
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
const R = join(import.meta.dir, '..')
const { decodificarHorno, subdividir } = await import(`${R}/src/lib/vivoHorno.ts`)
const [viejo, nuevo, bin, salida] = process.argv.slice(2)
const mod = { exports: {} as any }
new Function('module', 'exports', 'require', '__dirname', readFileSync(`${R}/public/vivo/draco/draco_decoder.js`).toString())(mod, mod.exports, createRequire(import.meta.url), '.')
const draco = await mod.exports()

function malla(f: string, nombre: string) {
  const glb = readFileSync(f), largo = glb.readUInt32LE(12), json = JSON.parse(glb.toString('utf8', 20, 20 + largo)), cuerpo = glb.subarray(28 + largo)
  const p = json.meshes[json.nodes.find((n: any) => n.name === nombre).mesh].primitives[0], ext = p.extensions.KHR_draco_mesh_compression, v = json.bufferViews[ext.bufferView]
  const datos = new Int8Array(cuerpo.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength))
  const d = new draco.Decoder(), buf = new draco.DecoderBuffer(), g = new draco.Mesh()
  buf.Init(datos, datos.length); d.DecodeBufferToMesh(buf, g)
  const leer = (s: string) => {
    const nv = g.num_points(), out = new Float32Array(nv * 3)
    if (ext.attributes[s] === undefined) return out
    const at = d.GetAttributeByUniqueId(g, ext.attributes[s]), a = new draco.DracoFloat32Array()
    d.GetAttributeFloatForAllPoints(g, at, a)
    const c = at.num_components()
    for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = a.GetValue(i * c + k)
    return out
  }
  const cara = new draco.DracoInt32Array(), tri = new Uint32Array(g.num_faces() * 3)
  for (let t = 0; t < g.num_faces(); t++) { d.GetFaceFromMesh(g, t, cara); for (let k = 0; k < 3; k++) tri[t * 3 + k] = cara.GetValue(k) }
  return { nv: g.num_points(), geo: { pos: leer('POSITION'), nor: leer('NORMAL'), col: leer('COLOR_0'), tri } }
}

const bruto = gunzipSync(readFileSync(bin)), horno = decodificarHorno(new Uint8Array(bruto))
const lh = bruto.readUInt32LE(0), cab = JSON.parse(bruto.subarray(4, 4 + lh).toString())
let p = 4 + lh
const trozos = new Map<string, Buffer>()
for (const m of cab.mesh) {
  const inicio = p
  for (let i = 0; i < m.n; i++) while (bruto[p++] & 0x80);
  p += 3 * m.n
  trozos.set(m.k, bruto.subarray(inicio, p))
}
const varint = (x: number) => { const o: number[] = []; while (x >= 0x80) { o.push((x & 0x7f) | 0x80); x >>>= 7 } o.push(x); return o }
for (const nombre of ['carga_red', 'carga_red_alien']) {
  const h = horno.get('ext/' + nombre)!, a = malla(viejo, nombre), b = malla(nuevo, nombre)
  const fa = subdividir(a.geo, h.l), fb = subdividir(b.geo, h.l)
  if (a.nv !== h.v || fa.pos.length / 3 !== h.w) throw new Error(`${nombre}: the shipped mesh is not the baked one (${a.nv}/${h.v}, ${fa.pos.length / 3}/${h.w})`)
  if (['pos', 'nor', 'tri'].every((k) => Buffer.from((a.geo as any)[k].buffer).equals(Buffer.from((b.geo as any)[k].buffer)))) { console.log(nombre, 'unchanged'); continue }
  const celda = 0.03, rejilla = new Map<string, number[]>()
  const llave = (x: number, y: number, z: number) => `${x},${y},${z}`
  const todo = new Float32Array(h.w * 3)
  for (let v = 0; v < h.w; v++) todo.set(h.resto ?? [0, 0, 0], v * 3)
  h.idx.forEach((v: number, k: number) => todo.set(h.rgb.subarray(k * 3, k * 3 + 3), v * 3))
  for (let v = 0; v < h.w; v++) {
    const c = llave(Math.floor(fa.pos[v * 3] / celda), Math.floor(fa.pos[v * 3 + 1] / celda), Math.floor(fa.pos[v * 3 + 2] / celda))
    if (!rejilla.has(c)) rejilla.set(c, [])
    rejilla.get(c)!.push(v)
  }
  const n = fb.pos.length / 3, rgb = new Float32Array(n * 3)
  let lejos = 0, sinLado = 0
  const dist = new Float32Array(n)
  const abiertos = [...h.idx.keys()].filter((k) => fa.pos[h.idx[k] * 3 + 2] >= 0.3)
  const medias = new Map<string, number[]>()
  const media = (nx: number, ny: number, nz: number) => {
    const c = [nx, ny, nz].map((v) => Math.round(v * 2))
    if (!medias.has(c.join())) {
      const l = Math.hypot(...c) || 1, suma = [0, 0, 0]
      const brillo = (k: number) => 0.2126 * h.rgb[k * 3] + 0.7152 * h.rgb[k * 3 + 1] + 0.0722 * h.rgb[k * 3 + 2]
      const mismos = abiertos.filter((k) => { const v = h.idx[k] * 3; return (fa.nor[v] * c[0] + fa.nor[v + 1] * c[1] + fa.nor[v + 2] * c[2]) / l >= 0.7 })
      const claros = mismos.sort((a, b) => brillo(b) - brillo(a)).slice(0, Math.ceil(mismos.length / 2))
      for (const k of claros) for (let j = 0; j < 3; j++) suma[j] += h.rgb[k * 3 + j]
      medias.set(c.join(), suma.map((x) => x / Math.max(1, claros.length)))
    }
    return medias.get(c.join())!
  }
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [fb.pos[i * 3], fb.pos[i * 3 + 1], fb.pos[i * 3 + 2]]
    let mejor = -1, d = Infinity, de2 = -1, d2 = Infinity
    for (let r = 1; r < 40 && mejor < 0; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      for (const k of rejilla.get(llave(Math.floor(x / celda) + dx, Math.floor(y / celda) + dy, Math.floor(z / celda) + dz)) ?? []) {
        const v = k * 3, q = (fa.pos[v] - x) ** 2 + (fa.pos[v + 1] - y) ** 2 + (fa.pos[v + 2] - z) ** 2
        if (q < d) { d = q; mejor = k }
        // same side of the surface first: a strap's underside must not take the lit top's colour
        if (q < d2 && fa.nor[v] * fb.nor[i * 3] + fa.nor[v + 1] * fb.nor[i * 3 + 1] + fa.nor[v + 2] * fb.nor[i * 3 + 2] > 0.5) { d2 = q; de2 = k }
      }
    }
    if (de2 >= 0 && Math.sqrt(d2) < 0.05) { mejor = de2; d = d2 } else sinLado++
    if (Math.sqrt(d) > 0.03) lejos++
    rgb.set(todo.subarray(mejor * 3, mejor * 3 + 3), i * 3)
    dist[i] = Math.sqrt(d)
    const t = nombre === 'carga_red' ? Math.min(1, Math.max(0, (dist[i] - 0.015) / 0.03)) : 0
    if (t) { const m = media(fb.nor[i * 3], fb.nor[i * 3 + 1], fb.nor[i * 3 + 2]); for (let j = 0; j < 3; j++) rgb[i * 3 + j] += (m[j] - rgb[i * 3 + j]) * t }
  }
  // nearest-source picks alternate along a narrow edge face: even them out among neighbours facing the same way
  const vecinos = Array.from({ length: n }, () => new Set<number>())
  for (let k = 0; k < fb.tri.length; k += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) vecinos[fb.tri[k + a]].add(fb.tri[k + b])
  // the straps everywhere; the net only where a cord moved, so the join with the light that stayed does not step
  for (let pase = 0; pase < (nombre === 'carga_red_alien' ? 4 : 12); pase++) {
    const antes = rgb.slice()
    for (let i = 0; i < n; i++) {
      if (nombre === 'carga_red' && dist[i] <= 0.015) continue
      let peso = 1
      for (const j of vecinos[i]) {
        if (fb.nor[i * 3] * fb.nor[j * 3] + fb.nor[i * 3 + 1] * fb.nor[j * 3 + 1] + fb.nor[i * 3 + 2] * fb.nor[j * 3 + 2] < 0.6) continue
        peso++
        for (let c = 0; c < 3; c++) rgb[i * 3 + c] += antes[j * 3 + c]
      }
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] /= peso
    }
  }
  const gain = rgb.reduce((m, v) => Math.max(m, v), 1e-6)
  const g8 = new Uint8Array(n), dr = new Uint8Array(n), db = new Uint8Array(n)
  const q = (v: number) => Math.round(Math.pow(v / gain, 1 / 2.2) * 255), tope = (v: number) => Math.min(255, Math.max(0, v))
  for (let i = 0; i < n; i++) { g8[i] = q(rgb[i * 3 + 1]); dr[i] = tope(q(rgb[i * 3]) - g8[i] + 128); db[i] = tope(q(rgb[i * 3 + 2]) - g8[i] + 128) }
  const idx: number[] = []
  for (let i = 0; i < n; i++) idx.push(...varint(i ? 1 : 0))
  trozos.set('ext/' + nombre, Buffer.concat([Buffer.from(idx), Buffer.from(g8), Buffer.from(dr), Buffer.from(db)]))
  const m = cab.mesh.find((m: any) => m.k === 'ext/' + nombre)
  Object.assign(m, { v: b.nv, w: n, n, gain })
  delete m.r
  console.log(nombre, { baked: h.idx.length, moved: n, fartherThan3cm: lejos, noSameSide: sinLado })
}
const json = Buffer.from(JSON.stringify(cab)), largo = Buffer.alloc(4)
largo.writeUInt32LE(json.length)
writeFileSync(salida, gzipSync(Buffer.concat([largo, json, ...cab.mesh.map((m: any) => trozos.get(m.k)!)]), { level: 9 }))
