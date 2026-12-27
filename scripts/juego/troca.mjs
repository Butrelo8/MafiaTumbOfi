#!/usr/bin/env node
// The truck for /juego/: copies of the live scene's three truck files without what a camera high behind it never shows, so the
// game stays under 3 MB on a phone. Nothing is re-encoded (the Draco buffers and textures are copied as they are), so the
// exterior's baked light still matches its vertices. Run it again if public/vivo/parada-*.glb change.
//   node scripts/juego/troca.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

/** Which mesh nodes each file keeps. */
const QUEDA = {
  // the cab: its interior hides behind the dark glass, except the headliner, which is the roof seen from above
  cabina: (n) => /^g63_(carpaint|vidrio|piel_blanca)$/.test(n),
  // the parts of the body that sit ahead of the windshield only
  carroceria: (n) => !/^g63_(luz_drl|vidrio_faro|rin_negro)/.test(n),
  // all of it: the rear wheels the page draws are copies of the front two that travel here
  carga: () => true,
}

function recortar(glb, queda) {
  const largo = glb.readUInt32LE(12)
  const json = JSON.parse(glb.toString('utf8', 20, 20 + largo))
  const bin = glb.subarray(20 + largo + 8)
  if (json.skins?.length || json.animations?.length) throw new Error('skins and animations are not handled')

  // nodes: the kept mesh nodes and the path down to them
  const nodos = []
  const visitar = (i) => {
    const n = json.nodes[i]
    const hijos = (n.children ?? []).map(visitar).filter((h) => h !== null)
    const conMalla = n.mesh !== undefined && queda(n.name)
    if (!conMalla && !hijos.length) return null
    const { children, mesh, ...resto } = n
    return nodos.push({ ...resto, ...(conMalla ? { mesh } : {}), ...(hijos.length ? { children: hijos } : {}) }) - 1
  }
  const escenas = json.scenes.map((s) => ({ ...s, nodes: s.nodes.map(visitar).filter((h) => h !== null) }))

  // everything else: keep what is referred to, in the order it is first met
  const tabla = (origen, copiar) => {
    const nuevo = new Map(), lista = []
    const usar = (i) => {
      if (!nuevo.has(i)) {
        const k = lista.push(null) - 1
        nuevo.set(i, k)
        lista[k] = copiar(structuredClone(origen[i]))
      }
      return nuevo.get(i)
    }
    return { usar, lista }
  }
  const trozos = []
  let fin = 0
  const vistas = tabla(json.bufferViews, (v) => {
    const desde = v.byteOffset ?? 0
    const relleno = (4 - (fin % 4)) % 4
    trozos.push(Buffer.alloc(relleno), bin.subarray(desde, desde + v.byteLength))
    fin += relleno
    v.byteOffset = fin
    fin += v.byteLength
    return v
  })
  const accesores = tabla(json.accessors, (a) => {
    for (const parte of a.sparse ? [a.sparse.indices, a.sparse.values] : []) parte.bufferView = vistas.usar(parte.bufferView)
    if (a.bufferView !== undefined) a.bufferView = vistas.usar(a.bufferView)
    return a
  })
  const imagenes = tabla(json.images ?? [], (i) => ({ ...i, bufferView: vistas.usar(i.bufferView) }))
  const muestras = tabla(json.samplers ?? [], (s) => s)
  const texturas = tabla(json.textures ?? [], (t) => {
    if (t.source !== undefined) t.source = imagenes.usar(t.source)
    if (t.sampler !== undefined) t.sampler = muestras.usar(t.sampler)
    const webp = t.extensions?.EXT_texture_webp
    if (webp) webp.source = imagenes.usar(webp.source)
    return t
  })
  const texturasDe = (o) => {
    for (const [k, v] of Object.entries(o)) {
      if (!v || typeof v !== 'object') continue
      if (/Texture$/.test(k)) v.index = texturas.usar(v.index)
      else texturasDe(v)
    }
  }
  // no normal maps: from 15 m away they change nothing, and they are 75 KB
  const materiales = tabla(json.materials, ({ normalTexture, ...m }) => (texturasDe(m), m))
  const mallas = tabla(json.meshes, (m) => {
    for (const p of m.primitives) {
      p.material = materiales.usar(p.material)
      for (const k of Object.keys(p.attributes)) p.attributes[k] = accesores.usar(p.attributes[k])
      if (p.indices !== undefined) p.indices = accesores.usar(p.indices)
      for (const t of p.targets ?? []) for (const k of Object.keys(t)) t[k] = accesores.usar(t[k])
      const draco = p.extensions?.KHR_draco_mesh_compression
      if (draco) draco.bufferView = vistas.usar(draco.bufferView)
    }
    return m
  })
  for (const n of nodos) if (n.mesh !== undefined) n.mesh = mallas.usar(n.mesh)

  const salida = {
    ...json, scenes: escenas, nodes: nodos, meshes: mallas.lista, materials: materiales.lista, accessors: accesores.lista, bufferViews: vistas.lista,
    buffers: [{ byteLength: fin }],
  }
  for (const [k, t] of [['images', imagenes], ['textures', texturas], ['samplers', muestras]]) if (t.lista.length) salida[k] = t.lista
  else delete salida[k]

  const relleno = (b, con) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, con)])
  const texto = relleno(Buffer.from(JSON.stringify(salida)), 0x20), cuerpo = relleno(Buffer.concat(trozos), 0)
  const cabeza = (n, tipo) => { const b = Buffer.alloc(8); b.writeUInt32LE(n, 0); b.writeUInt32LE(tipo, 4); return b }
  const total = 12 + 8 + texto.length + 8 + cuerpo.length
  const magia = Buffer.alloc(12)
  magia.write('glTF', 0); magia.writeUInt32LE(2, 4); magia.writeUInt32LE(total, 8)
  return Buffer.concat([magia, cabeza(texto.length, 0x4e4f534a), texto, cabeza(cuerpo.length, 0x004e4942), cuerpo])
}

mkdirSync('public/juego', { recursive: true })
for (const [nombre, queda] of Object.entries(QUEDA)) {
  const antes = readFileSync(`public/vivo/parada-${nombre}.glb`), despues = recortar(antes, queda)
  writeFileSync(`public/juego/${nombre}.glb`, despues)
  console.log(nombre, antes.length, '->', despues.length)
}
