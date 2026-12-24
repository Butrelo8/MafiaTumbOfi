import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const archivo = (r) => readFileSync(new URL(`../public/vivo/${r}`, import.meta.url))

/** The alien's positions and normals, decoded with the page's own Draco decoder. */
async function alien(nombre) {
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', '__dirname', archivo('draco/draco_decoder.js').toString())(mod, mod.exports, createRequire(import.meta.url), '.')
  const draco = await mod.exports()
  const glb = archivo(`${nombre}.glb`), largo = glb.readUInt32LE(12)
  const json = JSON.parse(glb.toString('utf8', 20, 20 + largo)), bin = glb.subarray(20 + largo + 8)
  const nodo = json.nodes.find((n) => n.name?.startsWith('k3_alien'))
  const ext = json.meshes[nodo.mesh].primitives[0].extensions.KHR_draco_mesh_compression
  const vista = json.bufferViews[ext.bufferView]
  const datos = new Int8Array(bin.subarray(vista.byteOffset ?? 0, (vista.byteOffset ?? 0) + vista.byteLength))
  const d = new draco.Decoder(), buf = new draco.DecoderBuffer(), g = new draco.Mesh()
  buf.Init(datos, datos.length)
  assert.ok(d.DecodeBufferToMesh(buf, g).ok())
  const leer = (semantica) => {
    const a = new draco.DracoFloat32Array()
    d.GetAttributeFloatForAllPoints(g, d.GetAttributeByUniqueId(g, ext.attributes[semantica]), a)
    return Array.from({ length: g.num_points() }, (_, v) => [0, 1, 2].map((k) => a.GetValue(v * 3 + k)))
  }
  const cara = new draco.DracoInt32Array()
  const tris = Array.from({ length: g.num_faces() }, (_, f) => { d.GetFaceFromMesh(g, f, cara); return [0, 1, 2].map((k) => cara.GetValue(k)) })
  return { pos: leer('POSITION'), nor: leer('NORMAL'), tris }
}

// review V6: the inflatable was hard-faceted beside smooth cases: each triangle had its own normals
for (const nombre of ['parada-carga', 'camion_extras']) {
  test(`${nombre}: el inflable tiene normales suaves`, async () => {
    const { pos, nor } = await alien(nombre)
    const primera = new Map()
    let partidas = 0
    pos.forEach((p, i) => {
      const k = p.map((x) => Math.round(x * 1e4)).join()
      const n = primera.get(k)
      if (!n) primera.set(k, nor[i])
      else if (n[0] * nor[i][0] + n[1] * nor[i][1] + n[2] * nor[i][2] < 0.98) partidas++
    })
    assert.ok(partidas < pos.length * 0.01, `${partidas} of ${pos.length} vertices disagree with their twin`)
  })
}

// the decimated TRELLIS mesh was loose patches with 12,700 open edges: lumpy under its own reflections, whatever its normals
for (const nombre of ['parada-carga', 'camion_extras']) {
  test(`${nombre}: el inflable es una piel cerrada`, async () => {
    const { pos, tris } = await alien(nombre)
    const soldado = new Map()
    const id = pos.map((p) => { const k = p.map((x) => Math.round(x * 1e4)).join(); if (!soldado.has(k)) soldado.set(k, soldado.size); return soldado.get(k) })
    const usos = new Map()
    for (const t of tris) for (let i = 0; i < 3; i++) {
      const a = id[t[i]], b = id[t[(i + 1) % 3]]
      if (a === b) continue
      const k = a < b ? `${a} ${b}` : `${b} ${a}`
      usos.set(k, (usos.get(k) ?? 0) + 1)
    }
    const abiertos = [...usos.values()].filter((n) => n === 1).length
    assert.ok(abiertos < usos.size * 0.01, `${abiertos} of ${usos.size} edges are open`)
  })
}
