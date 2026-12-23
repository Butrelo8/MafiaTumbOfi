// Grafts some meshes' baked light from a fresh bake into a shipped horno file (the format of scripts/vivo-horno-empaquetar.py), so a change to
// one mesh does not re-roll the Monte Carlo noise and the settings of every other. Prints the mean level of every mesh in both files: the
// untouched meshes should agree, or the fresh bake's parameters are not the shipped ones.
//   bun scripts/vivo-horno-injertar.mjs <shipped.bin> <fresh.bin> <key> [<key>...]     e.g. ext/carga_red ext/carga_red_alien
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'

const leer = (ruta) => {
  const b = gunzipSync(readFileSync(ruta))
  const lh = b.readUInt32LE(0)
  const cab = JSON.parse(b.subarray(4, 4 + lh).toString())
  let p = 4 + lh
  const trozos = new Map()
  for (const m of cab.mesh) {
    const inicio = p
    for (let i = 0; i < m.n; i++) while (b[p++] & 0x80);
    const g = b.subarray(p, p + m.n)
    let suma = 0
    for (const v of g) suma += (v / 255) ** 2.2
    p += 3 * m.n
    trozos.set(m.k, { m, bytes: b.subarray(inicio, p), nivel: (suma / Math.max(1, m.n)) * (m.gain ?? cab.gain) })
  }
  return { cab, trozos }
}

const [destino, fuente, ...claves] = process.argv.slice(2)
const viejo = leer(destino), nuevo = leer(fuente)
if (viejo.cab.l !== nuevo.cab.l || String(viejo.cab.bits) !== String(nuevo.cab.bits)) throw new Error('the two bakes differ in refinement length or bits')
for (const k of new Set([...viejo.trozos.keys(), ...nuevo.trozos.keys()])) {
  const a = viejo.trozos.get(k), b = nuevo.trozos.get(k)
  console.log(k.padEnd(28), 'shipped', a ? `${a.nivel.toFixed(4)} (${a.m.n})` : '-', ' fresh', b ? `${b.nivel.toFixed(4)} (${b.m.n})` : '-', claves.includes(k) ? ' <- grafted' : '')
}
for (const k of claves) if (!nuevo.trozos.has(k)) throw new Error(`${k} is not in the fresh bake`)
const orden = [...viejo.trozos.keys(), ...claves.filter((k) => !viejo.trozos.has(k))]
// the gain travels with its mesh
const elegidos = orden.map((k) => (claves.includes(k) ? { m: { ...nuevo.trozos.get(k).m, gain: nuevo.trozos.get(k).m.gain ?? nuevo.cab.gain }, bytes: nuevo.trozos.get(k).bytes } : viejo.trozos.get(k)))
const json = Buffer.from(JSON.stringify({ ...viejo.cab, mesh: elegidos.map((e) => e.m) }))
const largo = Buffer.alloc(4)
largo.writeUInt32LE(json.length)
writeFileSync(destino, gzipSync(Buffer.concat([largo, json, ...elegidos.map((e) => e.bytes)]), { level: 9 }))
console.log(destino, readFileSync(destino).length, 'bytes')
