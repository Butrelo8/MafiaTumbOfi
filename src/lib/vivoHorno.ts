// The cabin's baked light (ticket 23): per-vertex colours from blender/vivo_bake.py `cabina`, packed by scripts/vivo-horno-empaquetar.py
// (format in its docstring). A mesh whose vertex count differs from the one baked is skipped, so a re-cut GLB falls back to live light.
import { Box3, BufferAttribute, BufferGeometry, Color, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, type Material, type Object3D, type SkinnedMesh } from 'three'

export interface Malla { v: number; w: number; l: number; idx: Uint32Array; rgb: Float32Array; resto?: [number, number, number] }
export type Horno = Map<string, Malla>

/** Decodes the unzipped payload. rgb is linear, three floats per baked vertex. */
export function decodificarHorno(bytes: Uint8Array): Horno {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const lh = dv.getUint32(0, true)
  const cab = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + lh))) as { gain: number; l: number; mesh: { k: string; v: number; w: number; n: number; r?: [number, number, number]; gain?: number }[] }
  const salida: Horno = new Map()
  let p = 4 + lh
  const lin = (g: number, gain: number) => gain * Math.pow(Math.min(1, Math.max(0, g / 255)), 2.2)
  for (const { k, v, w, n, r, gain = cab.gain } of cab.mesh) {
    const idx = new Uint32Array(n)
    let acc = 0
    for (let i = 0; i < n; i++) {
      let x = 0, s = 0, b: number
      do { b = bytes[p++]; x |= (b & 0x7f) << s; s += 7 } while (b & 0x80)
      idx[i] = acc += x
    }
    const rgb = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const g = bytes[p + i], dr = bytes[p + n + i] - 128, db = bytes[p + 2 * n + i] - 128
      rgb[i * 3] = lin(g + dr, gain); rgb[i * 3 + 1] = lin(g, gain); rgb[i * 3 + 2] = lin(g + db, gain)
    }
    p += 3 * n
    salida.set(k, { v, w, l: cab.l, idx, rgb, resto: r })
  }
  return salida
}

/** Fetches and unzips a payload; null if it is missing or the browser has no DecompressionStream (the page then lights the cabin live). */
export async function leerHorno(url: string): Promise<Horno | null> {
  try {
    const r = await fetch(url)
    if (!r.ok || typeof DecompressionStream === 'undefined') return null
    return decodificarHorno(new Uint8Array(await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))
  } catch { return null }
}


export interface Malla3 { pos: Float32Array; nor: Float32Array; col: Float32Array; tri: ArrayLike<number> }

/** Edge-based midpoint refinement, the same rules as `subdividir` in blender/vivo_bake.py (the bake numbers its new vertices this way, so
 * the page must too; src/lib/vivoHorno.subdiv.json is its output on a fixture): every edge longer than `largo` splits at its midpoint, new ids follow the sorted (low, high) edge keys of each pass, and a
 * triangle is cut by how many of its edges split. A big flat face then has vertices to carry a gradient (the roof's spill). */
export function subdividir(g: Malla3, largo: number): Malla3 {
  let { pos, nor, col, tri } = g
  for (let pase = 0; pase < 8; pase++) {
    const n = pos.length / 3
    const claves = new Set<number>()
    const clave = (a: number, b: number) => (a < b ? a * n + b : b * n + a)
    for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) claves.add(clave(tri[t + k], tri[t + (k + 1) % 3]))
    const largas: number[] = []
    for (const c of [...claves].sort((x, y) => x - y)) {
      const a = Math.floor(c / n), b = c - a * n
      const dx = pos[a * 3] - pos[b * 3], dy = pos[a * 3 + 1] - pos[b * 3 + 1], dz = pos[a * 3 + 2] - pos[b * 3 + 2]
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) > largo) largas.push(c)
    }
    if (!largas.length) break
    const medio = new Map<number, number>()
    const np = new Float32Array((n + largas.length) * 3), nn = new Float32Array(np.length), nc = new Float32Array(np.length)
    np.set(pos); nn.set(nor); nc.set(col)
    largas.forEach((c, i) => {
      const a = Math.floor(c / n), b = c - a * n, o = (n + i) * 3
      medio.set(c, n + i)
      for (let k = 0; k < 3; k++) { np[o + k] = (pos[a * 3 + k] + pos[b * 3 + k]) / 2; nn[o + k] = nor[a * 3 + k] + nor[b * 3 + k]; nc[o + k] = (col[a * 3 + k] + col[b * 3 + k]) / 2 }
      const l = Math.hypot(nn[o], nn[o + 1], nn[o + 2]) || 1
      for (let k = 0; k < 3; k++) nn[o + k] /= l
    })
    const salida: number[] = []
    for (let t = 0; t < tri.length; t += 3) {
      const v0 = tri[t], v1 = tri[t + 1], v2 = tri[t + 2]
      const m01 = medio.get(clave(v0, v1)) ?? -1, m12 = medio.get(clave(v1, v2)) ?? -1, m20 = medio.get(clave(v2, v0)) ?? -1
      const k = +(m01 >= 0) + +(m12 >= 0) + +(m20 >= 0)
      const add = (...v: number[]) => salida.push(...v)
      if (k === 0) add(v0, v1, v2)
      else if (k === 3) add(v0, m01, m20, m01, v1, m12, m20, m12, v2, m01, m12, m20)
      else if (k === 1) {
        if (m01 >= 0) add(v0, m01, v2, m01, v1, v2)
        else if (m12 >= 0) add(v1, m12, v0, m12, v2, v0)
        else add(v2, m20, v1, m20, v0, v1)
      } else { // two split: rotate to (a, b, c) with the unsplit edge a-b, c the shared vertex; the quad (a, b, mbc, mca) is cut from its lower-id corner
        const [a, bb, c, mbc, mca] = m01 < 0 ? [v0, v1, v2, m12, m20] : m12 < 0 ? [v1, v2, v0, m20, m01] : [v2, v0, v1, m01, m12]
        add(mbc, c, mca)
        if (a < bb) add(a, bb, mbc, a, mbc, mca)
        else add(a, bb, mca, bb, mbc, mca)
      }
    }
    pos = np; nor = nn; col = nc; tri = salida
  }
  return { pos, nor, col, tri }
}

/** A geometry holding only the triangles `tris` (indices into the source's triangle list), vertices compacted; `viejo[i]` is the source vertex of new vertex i. */
function subgeometria(g: BufferGeometry, tris: number[]) {
  const ind = g.index!.array
  const nuevo = new Int32Array(g.attributes.position.count).fill(-1)
  const viejo: number[] = []
  const index = new Uint32Array(tris.length * 3)
  tris.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const v = ind[t * 3 + k]
      if (nuevo[v] < 0) { nuevo[v] = viejo.length; viejo.push(v) }
      index[i * 3 + k] = nuevo[v]
    }
  })
  const s = new BufferGeometry()
  for (const nombre of ['position', 'normal', 'color', 'uv']) {
    const a = g.attributes[nombre]
    if (!a) continue
    const out = new Float32Array(viejo.length * a.itemSize)
    viejo.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(v, c) })
    s.setAttribute(nombre, new BufferAttribute(out, a.itemSize))
  }
  s.setIndex(new BufferAttribute(index, 1))
  return { geo: s, viejo }
}

/** Desktop: the baked radiance goes in as emissive and the live diffuse is zeroed, so the lights keep only their highlights on the trim.
 * `oclusion` scales the colour the highlights tint with (a metal's reflectance), the page's cab occlusion that three's lights lack. */
export function materialHorno(m: MeshStandardMaterial, oclusion: number) {
  const c = m.clone()
  const anterior = m.onBeforeCompile // clone() drops it: the exterior's sweep (barrerExterior) patches the material first
  c.userData.horno = true
  c.onBeforeCompile = (s, r) => {
    anterior.call(m, s, r)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 horno;\nvarying vec3 vHorno;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHorno = horno;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHorno;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= ${oclusion.toFixed(3)};`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vHorno;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse = vec3(0.0);\nreflectedLight.indirectDiffuse = vec3(0.0);')
  }
  c.customProgramCacheKey = () => 'horno' + m.customProgramCacheKey()
  return c
}

const REFLEJA = /^g63_(aluminio|carbono|plastico|pantalla)/

/** Static cabin: for every baked g63 mesh under `g`, the triangles whose three vertices were baked move to a new mesh whose colours are the
 * bake (`materialHorno`; a phone's matte parts: an unlit MeshBasicMaterial); the mesh keeps the rest. Returns how many meshes were swapped. */
export function hornearCabina(g: Object3D, horno: Horno, telefono: boolean, oclusion = 0.3) {
  const propios = new Map<Material, Material>()
  let hechas = 0
  const mallas: Mesh[] = []
  g.traverse((o) => { if ((o as Mesh).isMesh) mallas.push(o as Mesh) })
  for (const m of mallas) {
    const h = horno.get('cabina/' + m.name)
    const mat = m.material as MeshStandardMaterial
    if (!h || Array.isArray(mat) || !m.geometry.index || m.geometry.attributes.position.count !== h.v) continue
    // the white paint in the cabin file is the hood and the cowl: the desktop bake, seen only from inside, is black there (max 0.006)
    if (!telefono && m.name === 'g63_carpaint') continue
    // the bake's vertex ids are those of the mesh refined by `subdividir` (same rules in the bake); a count that differs means another cut
    const src = m.geometry, nv = src.attributes.position.count
    const col0 = src.attributes.color
    const f = (a: typeof src.attributes.position | undefined) => { const o = new Float32Array(nv * 3); if (a) for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) o[i * 3 + c] = a.getComponent(i, c); return o }
    const fino = subdividir({ pos: f(src.attributes.position), nor: f(src.attributes.normal), col: f(col0), tri: src.index!.array }, h.l)
    if (fino.pos.length / 3 !== h.w) continue
    const completa = new BufferGeometry()
    completa.setAttribute('position', new BufferAttribute(fino.pos, 3))
    completa.setAttribute('normal', new BufferAttribute(fino.nor, 3))
    if (col0) completa.setAttribute('color', new BufferAttribute(fino.col, 3))
    completa.setIndex(new BufferAttribute(Uint32Array.from(fino.tri), 1))
    const rank = new Int32Array(h.w).fill(-1)
    h.idx.forEach((v, k) => { rank[v] = k })
    const ind = completa.index!.array, dentro: number[] = [], fuera: number[] = [], techo: number[] = []
    const normal = completa.attributes.normal
    const position = completa.attributes.position
    m.updateWorldMatrix(true, false)
    const world = m.matrixWorld.elements
    const posiciones = completa.attributes.position
    const caja = new Box3().setFromBufferAttribute(posiciones)
    const centro = caja.getCenter(new Vector3())
    for (let t = 0; t < ind.length / 3; t++) {
      const a = ind[t * 3], b = ind[t * 3 + 1], c = ind[t * 3 + 2]
      // GLTFLoader uses Y-up. The baked cameras are inside the cab, so outward roof faces must keep the live exterior material on phones.
      const y = (position.getX(a) * world[1] + position.getY(a) * world[5] + position.getZ(a) * world[9] + world[13]
        + position.getX(b) * world[1] + position.getY(b) * world[5] + position.getZ(b) * world[9] + world[13]
        + position.getX(c) * world[1] + position.getY(c) * world[5] + position.getZ(c) * world[9] + world[13]) / 3
      const nx = (normal.getX(a) + normal.getX(b) + normal.getX(c)) / 3
      const nz = (normal.getZ(a) + normal.getZ(b) + normal.getZ(c)) / 3
      const px = (posiciones.getX(a) + posiciones.getX(b) + posiciones.getX(c)) / 3 - centro.x
      const pz = (posiciones.getZ(a) + posiciones.getZ(b) + posiciones.getZ(c)) / 3 - centro.z
      const carroceriaExterior = m.name === 'g63_carpaint' && nx * px + nz * pz > 0.02
      const techoExterior = y > 1.5 && (normal.getY(a) + normal.getY(b) + normal.getY(c)) / 3 > 0.5
      if (telefono && (techoExterior || carroceriaExterior)) techo.push(t)
      else (rank[a] >= 0 && rank[b] >= 0 && rank[c] >= 0 ? dentro : fuera).push(t)
    }
    if (!dentro.length && !techo.length) continue
    if (dentro.length) {
      const { geo, viejo } = subgeometria(completa, dentro)
      const col = new Float32Array(viejo.length * 3)
      viejo.forEach((v, i) => col.set(h.rgb.subarray(rank[v] * 3, rank[v] * 3 + 3), i * 3))
      if (telefono && m.name === 'g63_piel_blanca') {
        for (let i = 0; i < col.length; i++) col[i] *= 0.25
        levantarNegros(col)
      }
      let material: Material
      // the bake has no gloss, so metal and plastic need live reflections to read as such: a phone draws only the matte rest unlit
      if (telefono && !REFLEJA.test(m.name)) {
        geo.deleteAttribute('color'); geo.setAttribute('color', new BufferAttribute(col, 3))
        if (!propios.has(mat)) propios.set(mat, Object.assign(new MeshBasicMaterial({ vertexColors: true, side: mat.side }), { name: mat.name }))
        material = propios.get(mat)!
      } else {
        geo.setAttribute('horno', new BufferAttribute(col, 3))
        if (!propios.has(mat)) propios.set(mat, materialHorno(mat, oclusion))
        material = propios.get(mat)!
      }
      const nueva = new Mesh(geo, material)
      nueva.name = m.name; nueva.userData = { ...m.userData, solo: true } // solo: the page's merge would drop the bake's attributes
      m.parent!.add(nueva)
    }
    if (techo.length) {
      const { geo } = subgeometria(completa, techo)
      const exterior = new Mesh(geo, mat)
      exterior.name = m.name
      m.parent!.add(exterior)
    }
    if (fuera.length) {
      m.geometry = subgeometria(completa, fuera).geo
      if (telefono) { // what no rail camera sees stays unlit too, in the mesh's mean baked colour (lit by nothing it would be black)
        const mean = [0, 0, 0]
        for (let i = 0; i < h.rgb.length; i++) mean[i % 3] += h.rgb[i] / (h.rgb.length / 3)
        m.material = new MeshBasicMaterial({ color: new Color(mean[0], mean[1], mean[2]), side: mat.side, name: mat.name })
        m.geometry.deleteAttribute('color')
      }
    } else m.removeFromParent()
    hechas++
  }
  if (telefono) quitarForro(g)
  return hechas
}

/** Leather the bake left black (crevices, and what lay under the shell `quitarForro` takes off) showed as hard slivers along the
 * seams: no channel goes under a quarter of the lit leather's mean. */
export function levantarNegros(col: Float32Array) {
  const media = [0, 0, 0]
  let n = 0
  for (let i = 0; i < col.length; i += 3) if (col[i] + col[i + 1] + col[i + 2] > 0.15) { for (let c = 0; c < 3; c++) media[c] += col[i + c]; n++ }
  if (!n) return
  for (let i = 0; i < col.length; i++) col[i] = Math.max(col[i], (media[i % 3] / n) * 0.25)
}

/** The source model lays a dark plastic shell on the seat leather, vertex on vertex, and leaves two bare rails floating over the
 * armrest: from a phone's opening camera both read as black slivers. Takes those plastic triangles out (three.js axes). */
export function quitarForro(g: Object3D) {
  const cuero: Mesh[] = [], plastico: Mesh[] = []
  g.updateMatrixWorld(true)
  g.traverse((o) => { if (o.name === 'g63_piel_blanca') cuero.push(o as Mesh); else if (o.name === 'g63_plastico') plastico.push(o as Mesh) })
  const D = 0.003, H = 2 * D, v = new Vector3() // cells twice D wide: a point's neighbours lie in 2 x 2 x 2 of them
  const celda = (x: number, y: number, z: number) => ((x + 4096) * 8192 + y + 4096) * 8192 + z + 4096
  const rejilla = new Map<number, number[]>()
  for (const m of cuero) {
    const p = m.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)
      const k = celda(Math.floor(v.x / H), Math.floor(v.y / H), Math.floor(v.z / H))
      const lista = rejilla.get(k)
      if (lista) lista.push(v.x, v.y, v.z); else rejilla.set(k, [v.x, v.y, v.z])
    }
  }
  const sobreCuero = () => {
    const x = Math.floor(v.x / H - 0.5), y = Math.floor(v.y / H - 0.5), z = Math.floor(v.z / H - 0.5)
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
      const l = rejilla.get(celda(x + a, y + b, z + c))
      if (l) for (let i = 0; i < l.length; i += 3) if ((l[i] - v.x) ** 2 + (l[i + 1] - v.y) ** 2 + (l[i + 2] - v.z) ** 2 <= D * D) return true
    }
    return false
  }
  const enRiel = () => Math.abs(Math.abs(v.x - 1.72) - 0.1) < 0.02 && v.y > 1 && v.y < 1.08 && v.z > -0.66 && v.z < -0.25
  for (const m of plastico) {
    const p = m.geometry.attributes.position, ind = m.geometry.index
    if (!ind) continue
    const clase = new Uint8Array(p.count) // 0 not looked at yet, 1 stays, 2 on the leather, 3 on a rail
    const ver = (i: number) => clase[i] || (clase[i] = (v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld), enRiel() ? 3 : sobreCuero() ? 2 : 1))
    const quedan: number[] = []
    for (let t = 0; t < ind.count; t += 3) {
      const a = ind.getX(t), b = ind.getX(t + 1), c = ind.getX(t + 2), x = ver(a), y = ver(b), z = ver(c)
      if (!(x === y && y === z && x > 1)) quedan.push(a, b, c)
    }
    if (quedan.length < ind.count) m.geometry.setIndex(quedan)
  }
}

const BRILLO_MIN = '0.03'
/** The share of its albedo a near-black texel of a head keeps, with no floor: hair, brows, moustache, beard and a cap's brim. */
const PELO = '0.75'
const CABEZA = /(Head|HeadTop_End|Neck)(_\d+)?$/
// A phone's light on a head is one smooth function (scripts/vivo-caras-suavizar.mjs), which evens the bake's noise but also takes
// every shadow under a brow, a lid or a nose; a desktop keeps them from its lamps, normal and occlusion maps. Put them back from the
// surface normal against where those lamps are (above and ahead, in the truck's frame): no light object, only this factor.
const LAMPARAS_DIR = 'vec3(0.0, 0.9, -0.44)'
/** The head's factor facing away from the lamps (warm, so the sockets and cheeks keep colour) and facing them. */
const SOMBRA = 'vec3(0.48, 0.34, 0.27)', LUZ = 'vec3(1.2, 1.12, 1.04)'
/** How much of its light a head's bright, colourless texel keeps: the eye whites, which the lids shade on a desktop. */
const BLANCO = '0.62'

/** How much of each vertex follows the head's bones (the neck too: the beard hangs on it). */
function pesoCabeza(m: SkinnedMesh) {
  const J = m.geometry.attributes.skinIndex, W = m.geometry.attributes.skinWeight
  const out = new Float32Array(m.geometry.attributes.position.count)
  if (!J || !W) return out
  const es = m.skeleton.bones.map((b) => CABEZA.test(b.name))
  for (let i = 0; i < out.length; i++) for (let j = 0; j < 4; j++) if (es[J.getComponent(i, j)]) out[i] += W.getComponent(i, j)
  return out
}

/** Phone cast: unlit, the texture times the baked light. Arms and hands carry their bake, the rest of a body one flat factor, each rig under its own
 * payload key (`tag/rig`). Skinned meshes without a payload (the cap's decals) take their rig's flat factor; the opening's `<rig>_cuerpo` bodies carry per-vertex light like the arms, from the `cuerpo/<rig>` payload. */
export function hornearReparto(g: Object3D, horno: Horno, tag: string) {
  g.traverse((o) => {
    const m = o as SkinnedMesh
    const mat = m.material as MeshStandardMaterial
    if (!m.isSkinnedMesh || Array.isArray(mat)) return
    const rig = /^[a-z]+_v5/.exec(m.name)?.[0]
    // the opening's simplified bodies (`<rig>_cuerpo`, ticket 31) carry their own per-vertex bake (the full cast's, carried over by position
    // in scripts/vivo-cuerpo-horno.mjs) under `cuerpo/<rig>`, so the swap to the full cast keeps their light
    const cuerpo = m.name === rig + '_cuerpo'
    const h = rig && horno.get(`${cuerpo ? 'cuerpo' : tag}/${rig}`)
    if (!h || !h.resto) return
    const n = m.geometry.attributes.position.count
    if (m.name === rig && n !== h.v) return
    const propio = (m.name === rig || cuerpo) && n === h.v
    const col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) col.set(h.resto, i * 3)
    if (propio) h.idx.forEach((v, k) => col.set(h.rgb.subarray(k * 3, k * 3 + 3), v * 3))
    m.geometry.setAttribute('color', new BufferAttribute(col, 3))
    const sin = new MeshBasicMaterial({
      map: mat.map, vertexColors: true, side: mat.side, transparent: mat.transparent, alphaTest: mat.alphaTest, depthWrite: mat.depthWrite,
      polygonOffset: mat.polygonOffset, polygonOffsetFactor: mat.polygonOffsetFactor, polygonOffsetUnits: mat.polygonOffsetUnits, name: mat.name,
    })
    m.geometry.setAttribute('cabeza', new BufferAttribute(pesoCabeza(m), 1))
    // the live page's environment gave near-black textures (a cap's crown) a dim sheen that an unlit material loses: lift the albedo's
    // floor. Not on a head's hair: under the baked light the floor turned it grey, so there the near-black texels keep PELO of themselves
    sin.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float cabeza;\nvarying float vCabeza;\nvarying float vForma;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCabeza = cabeza;')
        // the skinned normal exists by here (meshbasic builds it for a skinned mesh)
        .replace('#include <project_vertex>', `#include <project_vertex>
vForma = 1.0;
#ifdef USE_SKINNING
vForma = smoothstep(-0.35, 0.95, dot(normalize(inverseTransformDirection(transformedNormal, viewMatrix)), ${LAMPARAS_DIR}));
#endif`)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCabeza;\nvarying float vForma;')
        .replace('#include <map_fragment>', `#include <map_fragment>
float pelo = vCabeza * (1.0 - smoothstep(0.03, 0.09, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));
diffuseColor.rgb = diffuseColor.rgb * mix(1.0, ${PELO}, pelo) + ${BRILLO_MIN} * (1.0 - pelo);
float alto = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), bajo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
float blanco = vCabeza * smoothstep(0.3, 0.5, alto) * (1.0 - smoothstep(0.15, 0.3, (alto - bajo) / max(alto, 1e-4)));`)
        .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= mix(vec3(1.0), mix(${SOMBRA}, ${LUZ}, vForma), vCabeza) * mix(1.0, ${BLANCO}, blanco);`)
    }
    m.material = sin
  })
}


/** The refined geometry of `m` when its vertex count and refinement match the bake `h` (`subdividir`, same rules as the bake), else null. */
function geometriaFina(m: Mesh, h: Malla) {
  const src = m.geometry, nv = src.attributes.position.count
  if (!src.index || nv !== h.v) return null
  const col0 = src.attributes.color
  const f = (a: typeof src.attributes.position | undefined) => { const o = new Float32Array(nv * 3); if (a) for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) o[i * 3 + c] = a.getComponent(i, c); return o }
  const fino = subdividir({ pos: f(src.attributes.position), nor: f(src.attributes.normal), col: f(col0), tri: src.index.array }, h.l)
  if (fino.pos.length / 3 !== h.w) return null
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(fino.pos, 3))
  g.setAttribute('normal', new BufferAttribute(fino.nor, 3))
  if (col0) g.setAttribute('color', new BufferAttribute(fino.col, 3))
  if (src.attributes.uv) { if (fino.pos.length / 3 !== nv) return null; g.setAttribute('uv', src.attributes.uv) } // `subdividir` does not carry uv: a textured part stays live
  g.setIndex(new BufferAttribute(Uint32Array.from(fino.tri), 1))
  return g
}

/** Names of the exterior meshes the bake covers, so the page keeps them out of its static merge (the merge drops the bake's attributes). */
export function reservarExterior(g: Object3D, radiancia: Horno | null, oclusion: Horno | null) {
  g.traverse((o) => {
    if (!(o as Mesh).isMesh) return
    if (radiancia?.has('ext/' + o.name) || radiancia?.has('warm/' + o.name) || oclusion?.has('oclu/' + o.name)) o.userData.solo = true
  })
}

/** Exterior cut (ticket 40), after the page has put its own patches on the materials. Matte parts (`ext/`): the baked triangles move to a new mesh,
 * phone unlit with the bake as vertex colours, desktop the bake as emissive radiance with the lit material's highlights. Glossy parts (`warm/`,
 * `oclu/`): they keep the page's lights and environment; the bake adds a warm bounce (tinted by the paint, as emissive) and scales the indirect light
 * (hemisphere, environment) by the occlusion, so paint and chrome still reflect but sit on the road. Returns how many meshes changed. */
export function hornearExterior(g: Object3D, radiancia: Horno | null, oclusion: Horno | null, telefono: boolean, oclusionMate = 0.6, fuerzaOclusion = 0.8) {
  const propios = new Map<Material, Material>()
  const brillantes = new Map<Material, Material>()
  const mallas: Mesh[] = []
  g.traverse((o) => { if ((o as Mesh).isMesh) mallas.push(o as Mesh) })
  let hechas = 0
  for (const m of mallas) {
    const mat = m.material as MeshStandardMaterial
    if (Array.isArray(mat) || !m.geometry.index) continue
    const mate = radiancia?.get('ext/' + m.name)
    const calido = radiancia?.get('warm/' + m.name), oclu = oclusion?.get('oclu/' + m.name)
    if (mate) {
      const fina = geometriaFina(m, mate)
      if (!fina) continue
      const rank = new Int32Array(mate.w).fill(-1)
      mate.idx.forEach((v, k) => { rank[v] = k })
      const ind = fina.index!.array, dentro: number[] = [], fuera: number[] = []
      for (let t = 0; t < ind.length / 3; t++) (rank[ind[t * 3]] >= 0 && rank[ind[t * 3 + 1]] >= 0 && rank[ind[t * 3 + 2]] >= 0 ? dentro : fuera).push(t)
      if (!dentro.length) continue
      const { geo, viejo } = subgeometria(fina, dentro)
      const col = new Float32Array(viejo.length * 3)
      viejo.forEach((v, i) => col.set(mate.rgb.subarray(rank[v] * 3, rank[v] * 3 + 3), i * 3))
      let material: Material
      if (telefono) {
        geo.deleteAttribute('color'); geo.setAttribute('color', new BufferAttribute(col, 3))
        if (!propios.has(mat)) propios.set(mat, Object.assign(new MeshBasicMaterial({ vertexColors: true, side: mat.side }), { name: mat.name }))
        material = propios.get(mat)!
      } else {
        geo.setAttribute('horno', new BufferAttribute(col, 3))
        if (!propios.has(mat)) propios.set(mat, materialHorno(mat, oclusionMate))
        material = propios.get(mat)!
      }
      const nueva = new Mesh(geo, material)
      nueva.name = 'horno_' + m.name // not `g63_*`: the sweep (barrerExterior) already ran and must not take this mesh again
      nueva.userData = { ...m.userData, solo: true }
      nueva.position.copy(m.position); nueva.quaternion.copy(m.quaternion); nueva.scale.copy(m.scale)
      m.parent!.add(nueva)
      if (fuera.length) m.geometry = subgeometria(fina, fuera).geo
      else m.removeFromParent()
      hechas++
    } else if (calido || oclu) {
      const fina = geometriaFina(m, (calido ?? oclu)!)
      if (!fina) continue
      const n = fina.attributes.position.count
      const horno = new Float32Array(n * 3), oc = new Float32Array(n).fill(1)
      calido?.idx.forEach((v, k) => horno.set(calido.rgb.subarray(k * 3, k * 3 + 3), v * 3))
      oclu?.idx.forEach((v, k) => { oc[v] = oclu.rgb[k * 3] })
      fina.setAttribute('horno', new BufferAttribute(horno, 3))
      fina.setAttribute('oclu', new BufferAttribute(oc, 1))
      m.geometry = fina
      if (!brillantes.has(mat)) brillantes.set(mat, materialBrillante(mat, fuerzaOclusion))
      m.material = brillantes.get(mat)!
      hechas++
    }
  }
  return hechas
}

/** A glossy material that keeps its lights and environment: `horno` adds a warm bounce (times the paint's colour) and `oclu` scales the indirect light. */
function materialBrillante(m: MeshStandardMaterial, fuerza: number) {
  const c = m.clone()
  const anterior = m.onBeforeCompile
  c.userData.horno = true
  c.onBeforeCompile = (s, r) => {
    anterior.call(m, s, r)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 horno;\nattribute float oclu;\nvarying vec3 vHorno;\nvarying float vOclu;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHorno = horno;\nvOclu = oclu;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHorno;\nvarying float vOclu;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vHorno * (0.5 * diffuseColor.rgb + 0.04);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nfloat oc = mix(1.0, vOclu, ${fuerza.toFixed(3)});\nreflectedLight.indirectDiffuse *= oc;\nreflectedLight.indirectSpecular *= oc;`)
  }
  c.customProgramCacheKey = () => 'brillante' + m.customProgramCacheKey()
  return c
}
