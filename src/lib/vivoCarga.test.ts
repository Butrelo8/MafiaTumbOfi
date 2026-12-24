// The cargo's baked light is keyed by vertex: a mesh re-cut without carrying its bake over is lit live without any error.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { decodificarHorno } from './vivoHorno'

const VIVO = join(import.meta.dir, '../../public/vivo')

async function puntos() {
  const glb = readFileSync(join(VIVO, 'parada-carga.glb')), largo = glb.readUInt32LE(12)
  const json = JSON.parse(glb.toString('utf8', 20, 20 + largo)), cuerpo = glb.subarray(28 + largo)
  const mod = { exports: {} as any }
  new Function('module', 'exports', 'require', '__dirname', readFileSync(join(VIVO, 'draco/draco_decoder.js')).toString())(mod, mod.exports, createRequire(import.meta.url), '.')
  const draco = await mod.exports()
  return (nombre: string) => {
    const p = json.meshes[json.nodes.find((n: any) => n.name === nombre).mesh].primitives[0], v = json.bufferViews[p.extensions.KHR_draco_mesh_compression.bufferView]
    const datos = new Int8Array(cuerpo.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength))
    const d = new draco.Decoder(), buf = new draco.DecoderBuffer(), g = new draco.Mesh()
    buf.Init(datos, datos.length)
    d.DecodeBufferToMesh(buf, g)
    return { n: g.num_points() as number, atributos: Object.keys(p.attributes) }
  }
}

test('el horno de la carga casa con la red y las cinchas, en escritorio y teléfono', async () => {
  const malla = await puntos()
  for (const t of ['d', 'p']) {
    const horno = decodificarHorno(new Uint8Array(gunzipSync(readFileSync(join(VIVO, `exterior-horno-${t}.bin`)))))
    for (const nombre of ['carga_red', 'carga_red_alien']) expect([t, nombre, horno.get(`ext/${nombre}`)!.v]).toEqual([t, nombre, malla(nombre).n])
  }
  // the soft bags' cord shadows and folds: a re-cut that drops them leaves flat bags, without any error
  for (const n of ['k3_bolsa', 'k3_mochila', 'k3_guitarra_a', 'k3_guitarra_b']) expect([n, malla(n).atributos.includes('COLOR_0')]).toEqual([n, true])
})
