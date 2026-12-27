import { describe, expect, test } from 'bun:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { Bone, BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderLib, Skeleton, SkinnedMesh } from 'three'
import { decodificarHorno, hornearCabina, hornearExterior, hornearReparto, levantarNegros, quitarForro, reservarExterior, subdividir } from './vivoHorno'
import fixture from './vivoHorno.subdiv.json'

// the layout scripts/vivo-horno-empaquetar.py writes: u32 header length, JSON, then per mesh varint index deltas and the G, R-G, B-G planes
function empaquetar(gain: number, mallas: { k: string; v: number; idx: number[]; g: number[]; dr: number[]; db: number[]; r?: number[]; gain?: number }[]) {
  const cab = new TextEncoder().encode(JSON.stringify({ gain, bits: [8, 8], l: 99, mesh: mallas.map((m) => ({ k: m.k, v: m.v, w: m.v, n: m.idx.length, r: m.r, gain: m.gain })) }))
  const cuerpo: number[] = []
  for (const m of mallas) {
    let prev = 0
    for (const i of m.idx) { let d = i - prev; prev = i; while (d >= 0x80) { cuerpo.push((d & 0x7f) | 0x80); d >>= 7 } cuerpo.push(d) }
    cuerpo.push(...m.g, ...m.dr.map((x) => x + 128), ...m.db.map((x) => x + 128))
  }
  const out = new Uint8Array(4 + cab.length + cuerpo.length)
  new DataView(out.buffer).setUint32(0, cab.length, true)
  out.set(cab, 4); out.set(cuerpo, 4 + cab.length)
  return out
}

describe('baked cabin light', () => {
  test('opening body bakes are present for all four riders', () => {
    const bytes = new Uint8Array(gunzipSync(readFileSync(new URL('../../public/vivo/cabina-horno-p.bin', import.meta.url))))
    const keys = [...decodificarHorno(bytes).keys()]
    expect(keys).toEqual(expect.arrayContaining(['cuerpo/alejandro_v5', 'cuerpo/diego_v5', 'cuerpo/hector_v5', 'cuerpo/manager_v5']))
  })

  // the phone's light is keyed by vertex, and the loader skips a bake whose count does not match the mesh without saying so
  test('every rider\'s bake counts the vertices of the mesh it lights', () => {
    const vertices = (archivo: string) => {
      const b = readFileSync(new URL(`../../public/vivo/${archivo}`, import.meta.url))
      const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString())
      return new Map<string, number>(g.nodes.filter((n: any) => n.mesh !== undefined).map((n: any) => [n.name, g.accessors[g.meshes[n.mesh].primitives[0].attributes.POSITION].count]))
    }
    const horno = (archivo: string) => decodificarHorno(new Uint8Array(gunzipSync(readFileSync(new URL(`../../public/vivo/${archivo}`, import.meta.url)))))
    const entero = vertices('reparto.glb'), apertura = vertices('parada-brazos.glb'), deEntero = horno('cabina-horno-reparto-p.bin'), deApertura = horno('cabina-horno-p.bin')
    for (const q of ['alejandro', 'diego', 'hector', 'manager']) {
      expect(deEntero.get(`reparto/${q}_v5`)!.v).toBe(entero.get(`${q}_v5`)!)
      expect(deApertura.get(`cuerpo/${q}`) ?? deApertura.get(`cuerpo/${q}_v5`)).toBeDefined()
      expect((deApertura.get(`cuerpo/${q}_v5`) ?? deApertura.get(`cuerpo/${q}`))!.v).toBe(apertura.get(`${q}_v5_cuerpo`)!)
      const brazos = deApertura.get(`brazos/${q}_v5`)
      if (brazos) expect(brazos.v).toBe(apertura.get(`${q}_v5`)!)
    }
  })

  // the page draws a triangle with an unbaked vertex under its live lights: on the roof straps that was a bright patch with hard edges at stop 2
  test('the roof straps are baked whole: no triangle is left to the live light', () => {
    for (const t of ['p', 'd']) {
      const bytes = new Uint8Array(gunzipSync(readFileSync(new URL(`../../public/vivo/exterior-horno-${t}.bin`, import.meta.url))))
      const correas = decodificarHorno(bytes).get('ext/carga_red_alien')!
      expect(correas.idx.length).toBe(correas.w)
    }
  })

  test('a mesh with its own gain is read with it, the others with the shared one', () => {
    const uno = { v: 1, idx: [0], g: [255], dr: [0], db: [0] }
    const h = decodificarHorno(empaquetar(4, [{ k: 'cabina/a', ...uno, gain: 0.1 }, { k: 'cabina/b', ...uno }]))
    expect(h.get('cabina/a')!.rgb[1]).toBeCloseTo(0.1, 5)
    expect(h.get('cabina/b')!.rgb[1]).toBeCloseTo(4, 5)
  })

  // a dark part packed under a bright one's gain keeps a handful of steps and shows green and purple patches
  test('every mesh of the phone bakes uses its range', () => {
    for (const nombre of ['cabina-horno-p', 'cabina-horno-reparto-p']) {
      const h = decodificarHorno(new Uint8Array(gunzipSync(readFileSync(new URL(`../../public/vivo/${nombre}.bin`, import.meta.url)))))
      const bytes = gunzipSync(readFileSync(new URL(`../../public/vivo/${nombre}.bin`, import.meta.url)))
      const cab = JSON.parse(bytes.subarray(4, 4 + bytes.readUInt32LE(0)).toString()) as { gain: number; mesh: { k: string; gain?: number }[] }
      for (const { k, gain = cab.gain } of cab.mesh.filter((m) => !m.k.startsWith('cuerpo/'))) {
        expect({ k, usa: h.get(k)!.rgb.reduce((a, b) => Math.max(a, b), 0) > gain / 2 }).toEqual({ k, usa: true })
      }
    }
  })

  test('refinement matches the bake\'s (blender/vivo_bake.py) output on the fixture', () => {
    const f = fixture
    const out = subdividir({ pos: Float32Array.from(f.pos.flat()), nor: Float32Array.from(f.pos.map(() => [0, 0, 1]).flat()), col: Float32Array.from(f.col.flat()), tri: f.tri.flat() }, f.largo)
    expect(out.pos.length / 3).toBe(f.out_pos.length)
    expect(Array.from(out.pos)).toEqual(f.out_pos.flat())
    // triangle order differs (the bake groups them by case); as sets of triples, up to rotation, they are the same
    const triples = (a: ArrayLike<number>) => { const o: string[] = []; for (let i = 0; i < a.length; i += 3) { const t = [a[i], a[i + 1], a[i + 2]], m = t.indexOf(Math.min(...t)); o.push([t[m], t[(m + 1) % 3], t[(m + 2) % 3]].join()) } return o.sort() }
    expect(triples(out.tri)).toEqual(triples(f.out_tri.flat()))
    expect(Array.from(out.col).map((x) => +x.toFixed(5))).toEqual(f.out_col.flat().map((x) => +x.toFixed(5)))
  })

  test('decodes varint indices and gamma planes to linear colours', () => {
    const h = decodificarHorno(empaquetar(4, [{ k: 'cabina/g63_plastico', v: 400, idx: [3, 130, 400 - 1], g: [255, 0, 128], dr: [0, 0, 0], db: [0, 0, 0] }]))
    const m = h.get('cabina/g63_plastico')!
    expect([...m.idx]).toEqual([3, 130, 399])
    expect(m.rgb[0]).toBeCloseTo(4, 5)
    expect(m.rgb[3]).toBe(0)
    expect(m.rgb[6]).toBeCloseTo(4 * Math.pow(128 / 255, 2.2), 5)
    expect(m.rgb[7]).toBeCloseTo(m.rgb[6], 6) // no chroma offset: r = g = b
  })

  // two triangles over four vertices; vertices 0-2 are baked, so the first triangle moves out and the second stays
  const malla = (nombre = 'g63_plastico') => {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3))
    geo.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3))
    geo.setAttribute('color', new BufferAttribute(new Float32Array(12).fill(0.5), 3))
    geo.setIndex([0, 1, 2, 2, 1, 3])
    const m = new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, name: 'web_plastico' }))
    m.name = nombre
    const g = new Group()
    g.add(m)
    return { g, m }
  }
  const payload = (v: number, nombre = 'g63_plastico') => decodificarHorno(empaquetar(1, [{ k: `cabina/${nombre}`, v, idx: [0, 1, 2], g: [255, 255, 255], dr: [0, 0, 0], db: [0, 0, 0] }]))

  test('phone: metal, plastic and screen keep live reflections over the bake', () => {
    for (const nombre of ['g63_aluminio', 'g63_carbono', 'g63_plastico', 'g63_pantalla']) {
      const { g, m } = malla(nombre)
      expect(hornearCabina(g, payload(4, nombre), true)).toBe(1)
      const material = (g.children.find((c) => c !== m) as Mesh).material as MeshStandardMaterial
      expect(material).toBeInstanceOf(MeshStandardMaterial)
      expect(material.userData.horno).toBe(true)
    }
  })

  test('phone: the baked triangles of a matte part become an unlit mesh, the rest stays', () => {
    const { g, m } = malla('g63_goma')
    expect(hornearCabina(g, payload(4, 'g63_goma'), true)).toBe(1)
    const nueva = g.children.find((c) => c !== m) as Mesh
    expect(nueva.material).toBeInstanceOf(MeshBasicMaterial)
    expect(nueva.geometry.index!.count).toBe(3)
    expect(nueva.geometry.attributes.position.count).toBe(3)
    expect(nueva.geometry.attributes.color.getX(0)).toBeCloseTo(1, 5)
    expect(m.geometry.index!.count).toBe(3)
  })

  test('phone: upward white leather uses a reduced bake while roof faces keep the live exterior material', () => {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array([
      0, 1, 0, 1, 1, 0, 0, 1, 1,
      0, 0, 0, 1, 0, 0, 0, 0, 1,
      0, -1, 0, 1, -1, 0, 0, -1, 1,
    ]), 3))
    geo.setAttribute('normal', new BufferAttribute(new Float32Array([
      0, 1, 0, 0, 1, 0, 0, 1, 0,
      0, 1, 0, 0, 1, 0, 0, 1, 0,
      1, 0, 0, 1, 0, 0, 1, 0, 0,
    ]), 3))
    geo.setAttribute('color', new BufferAttribute(new Float32Array(27).fill(0.5), 3))
    geo.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8])
    const exterior = new MeshStandardMaterial({ vertexColors: true, name: 'web_plastico' })
    const m = new Mesh(geo, exterior)
    m.name = 'g63_piel_blanca'
    const g = new Group()
    g.position.y = 1
    g.add(m)
    const h = decodificarHorno(empaquetar(1, [{
      k: 'cabina/g63_piel_blanca', v: 9, idx: [0, 1, 2, 3, 4, 5],
      g: [255, 255, 255, 255, 255, 255], dr: [0, 0, 0, 0, 0, 0], db: [0, 0, 0, 0, 0, 0],
    }]))

    hornearCabina(g, h, true)

    const techo = g.children.find((o) => o !== m && (o as Mesh).material === exterior) as Mesh
    expect(techo).toBeDefined()
    expect(techo.material).toBe(exterior)
    expect(techo.geometry.index!.count).toBe(3)
    expect(techo.geometry.attributes.normal.getY(0)).toBe(1)
    const asiento = g.children.find((o) => o !== m && o !== techo) as Mesh
    expect(asiento.material).toBeInstanceOf(MeshBasicMaterial)
    expect(asiento.geometry.index!.count).toBe(3)
    expect(asiento.geometry.attributes.color.getX(0)).toBeCloseTo(0.25, 5)
    expect(m.geometry.index!.count).toBe(3)
  })

  test('phone: outward g63 paint panels keep the live exterior material', () => {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array([
      1, 0, 0, 1, 1, 0, 1, 0, 1,
      -1, 0, 0, -1, 1, 0, -1, 0, 1,
    ]), 3))
    geo.setAttribute('normal', new BufferAttribute(new Float32Array([
      1, 0, 0, 1, 0, 0, 1, 0, 0,
      1, 0, 0, 1, 0, 0, 1, 0, 0,
    ]), 3))
    geo.setIndex([0, 1, 2, 3, 4, 5])
    const exterior = new MeshStandardMaterial({ name: 'g63_carpaint' })
    const m = new Mesh(geo, exterior)
    m.name = 'g63_carpaint'
    const g = new Group(); g.add(m)
    const h = decodificarHorno(empaquetar(1, [{ k: 'cabina/g63_carpaint', v: 6, idx: [0, 1, 2], g: [0, 0, 0], dr: [0, 0, 0], db: [0, 0, 0] }]))

    hornearCabina(g, h, true)

    const panelExterior = g.children.find((o) => o !== m) as Mesh
    expect(panelExterior).toBeDefined()
    expect(panelExterior.material).toBe(exterior)
    expect(panelExterior.geometry.index!.count).toBe(3)
    expect(m.geometry.index!.count).toBe(3)
  })

  test('desktop: the bake travels as `horno` and the material is the lit one with its diffuse cut', () => {
    const { g, m } = malla()
    hornearCabina(g, payload(4), false)
    const nueva = g.children.find((c) => c !== m) as Mesh
    expect(nueva.material).toBeInstanceOf(MeshStandardMaterial)
    expect((nueva.material as MeshStandardMaterial).userData.horno).toBe(true)
    expect(nueva.geometry.attributes.horno.count).toBe(3)
    expect(nueva.geometry.attributes.color.getX(0)).toBeCloseTo(0.5, 5) // the albedo stays
  })

  // the hood and cowl paint ship in the cabin file, and the cabin cameras never see it from outside: its desktop bake is black, and
  // drawn from it the hood showed a dark patch with stair-stepped edges at stop 2
  test('desktop: the white paint never takes the cabin bake', () => {
    const { g, m } = malla('g63_carpaint')
    const material = m.material
    expect(hornearCabina(g, payload(4, 'g63_carpaint'), false)).toBe(0)
    expect(g.children).toEqual([m])
    expect(m.material).toBe(material)
    expect(m.geometry.index!.count).toBe(6)
  })

  test('a re-cut mesh (different vertex count) keeps its live light', () => {
    const { g, m } = malla()
    expect(hornearCabina(g, payload(5), true)).toBe(0)
    expect(g.children).toEqual([m])
    expect(m.geometry.index!.count).toBe(6)
  })

  test('phone cast: the texture times the bake on the arms, one flat factor elsewhere', () => {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(9), 3))
    const body = new SkinnedMesh(geo, new MeshStandardMaterial())
    body.name = 'hector_v5'
    const h = decodificarHorno(empaquetar(2, [{ k: 'reparto/hector_v5', v: 3, idx: [1], g: [255], dr: [0], db: [0], r: [0.25, 0.25, 0.25] }]))
    hornearReparto(body, h, 'reparto')
    expect(body.material).toBeInstanceOf(MeshBasicMaterial)
    const c = geo.attributes.color
    expect(c.getX(0)).toBeCloseTo(0.25, 5)
    expect(c.getX(1)).toBeCloseTo(2, 5)
  })

  // the manager's brows, moustache, beard and brim came out grey on phones: the floor added to every albedo, under the baked light
  test('phone cast: near-black texels of a head take no albedo floor, the body keeps it', () => {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(9), 3))
    geo.setAttribute('skinIndex', new BufferAttribute(new Uint16Array([0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0]), 4))
    geo.setAttribute('skinWeight', new BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4))
    const body = new SkinnedMesh(geo, new MeshStandardMaterial())
    body.name = 'manager_v5'
    body.bind(new Skeleton(['mixamorigHead', 'mixamorigNeck_1', 'mixamorigSpine'].map((n) => Object.assign(new Bone(), { name: n }))))
    hornearReparto(body, decodificarHorno(empaquetar(2, [{ k: 'reparto/manager_v5', v: 3, idx: [], g: [], dr: [], db: [], r: [1, 1, 1] }])), 'reparto')
    expect(Array.from(geo.attributes.cabeza.array)).toEqual([1, 1, 0])
    const sh = { vertexShader: ShaderLib.basic.vertexShader, fragmentShader: ShaderLib.basic.fragmentShader }
    ;(body.material as unknown as MeshBasicMaterial).onBeforeCompile(sh as never, null as never)
    expect(sh.vertexShader).toContain('vCabeza = cabeza;')
    expect(sh.fragmentShader).toContain('* (1.0 - pelo)')
    // the head's form and the eye whites: from the skinned normal, on the head only
    expect(sh.vertexShader).toContain('dot(normalize(inverseTransformDirection(transformedNormal, viewMatrix))')
    expect(sh.fragmentShader).toContain('vForma), vCabeza) * mix(1.0,')
  })

  test('opening body (`<rig>_cuerpo`) takes its own `cuerpo/<rig>` bake, per vertex, and its flat factor elsewhere', () => {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(9), 3))
    const cuerpo = new SkinnedMesh(geo, new MeshStandardMaterial())
    cuerpo.name = 'diego_v5_cuerpo'
    const h = decodificarHorno(empaquetar(2, [
      { k: 'brazos/diego_v5', v: 99, idx: [], g: [], dr: [], db: [], r: [0.9, 0.9, 0.9] },
      { k: 'cuerpo/diego_v5', v: 3, idx: [2], g: [255], dr: [0], db: [0], r: [0.25, 0.5, 0.75] },
    ]))
    hornearReparto(cuerpo, h, 'brazos')
    expect(cuerpo.material).toBeInstanceOf(MeshBasicMaterial)
    expect(geo.attributes.color.getY(0)).toBeCloseTo(0.5, 5) // no baked vertex: the flat factor
    expect(geo.attributes.color.getX(2)).toBeCloseTo(2, 5) // baked vertex
  })

  // ticket 40: the exterior cut. Same two-triangle mesh; `ext/` is a matte part, `warm/` + `oclu/` a glossy one
  const exterior = (k: string, idx: number[], g: number[]) => decodificarHorno(empaquetar(1, [{ k, v: 4, idx, g, dr: g.map(() => 0), db: g.map(() => 0) }]))

  test('exterior matte part, phone: the baked triangles move to an unlit mesh the sweep will not take again', () => {
    const { g, m } = malla()
    expect(hornearExterior(g, exterior('ext/g63_plastico', [0, 1, 2], [255, 255, 255]), null, true)).toBe(1)
    const nueva = g.children.find((c) => c !== m) as Mesh
    expect(nueva.material).toBeInstanceOf(MeshBasicMaterial)
    expect(nueva.name).toBe('horno_g63_plastico')
    expect(nueva.geometry.index!.count).toBe(3)
    expect(nueva.geometry.attributes.color.getX(0)).toBeCloseTo(1, 5)
    expect(m.geometry.index!.count).toBe(3)
  })

  test('exterior matte part, desktop: the bake is emissive `horno` and the sweep patch on the material still runs', () => {
    const { g, m } = malla()
    let barrido = 0
    ;(m.material as MeshStandardMaterial).onBeforeCompile = () => { barrido++ }
    hornearExterior(g, exterior('ext/g63_plastico', [0, 1, 2], [255, 255, 255]), null, false)
    const nueva = g.children.find((c) => c !== m) as Mesh
    const mat = nueva.material as MeshStandardMaterial
    expect(mat.userData.horno).toBe(true)
    expect(nueva.geometry.attributes.horno.count).toBe(3)
    const sombreador = { vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>\n#include <lights_fragment_end>' }
    mat.onBeforeCompile(sombreador as never, undefined as never)
    expect(barrido).toBe(1)
    expect(sombreador.fragmentShader).toContain('totalEmissiveRadiance += vHorno')
  })

  test('exterior glossy part keeps its standard material and lights: it gains `horno` and `oclu`, and its occlusion scales only the indirect light', () => {
    const { g, m } = malla()
    const calido = exterior('warm/g63_plastico', [0, 1], [255, 255]), oclu = exterior('oclu/g63_plastico', [0, 1, 2, 3], [255, 128, 128, 255])
    expect(hornearExterior(g, calido, oclu, true)).toBe(1)
    expect(g.children).toEqual([m])
    const mat = m.material as MeshStandardMaterial
    expect(mat).toBeInstanceOf(MeshStandardMaterial)
    expect(m.geometry.attributes.horno.getX(0)).toBeCloseTo(1, 5)
    expect(m.geometry.attributes.horno.getX(2)).toBe(0)
    expect(m.geometry.attributes.oclu.getX(0)).toBeCloseTo(1, 5)
    expect(m.geometry.attributes.oclu.getX(1)).toBeLessThan(0.3)
    const sombreador = { vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <emissivemap_fragment>\n#include <lights_fragment_end>' }
    mat.onBeforeCompile(sombreador as never, undefined as never)
    expect(sombreador.fragmentShader).toContain('reflectedLight.indirectSpecular *=')
    expect(sombreador.fragmentShader).not.toContain('reflectedLight.directDiffuse')
  })

  test('exterior: `reservarExterior` keeps baked meshes out of the merge; a re-cut mesh keeps its live light', () => {
    const { g, m } = malla()
    reservarExterior(g, exterior('ext/g63_plastico', [0], [255]), null)
    expect(m.userData.solo).toBe(true)
    const otroCorte = decodificarHorno(empaquetar(1, [{ k: 'ext/g63_plastico', v: 5, idx: [0], g: [255], dr: [0], db: [0] }]))
    expect(hornearExterior(g, otroCorte, null, true)).toBe(0)
    expect(g.children).toEqual([m])
  })
})

describe('phone slivers at stop 1', () => {
  const malla = (nombre: string, tris: number[][]) => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(tris.flat()), 3))
    g.setIndex(Array.from({ length: tris.length }, (_, i) => i))
    const m = new Mesh(g, new MeshBasicMaterial())
    m.name = nombre
    return m
  }

  test('the plastic that lies on the leather and the rails over the armrest go; the console stays', () => {
    const cuero = [[1.9, 0.8, -0.7], [1.92, 0.8, -0.7], [1.9, 0.8, -0.75]]
    const sobre = cuero.map(([x, y, z]) => [x + 0.001, y + 0.001, z])
    const riel = [[1.815, 1.035, -0.6], [1.82, 1.035, -0.6], [1.815, 1.035, -0.4]]
    const consola = [[1.7, 1.05, -0.8], [1.75, 1.05, -0.8], [1.7, 1.05, -0.85]]
    const plastico = malla('g63_plastico', [...sobre, ...riel, ...consola])
    const g = new Group().add(malla('g63_piel_blanca', cuero), plastico)
    quitarForro(g)
    expect(Array.from(plastico.geometry.index!.array)).toEqual([6, 7, 8])
  })

  test('black leather comes up to a quarter of the lit mean and lit leather stays', () => {
    const col = new Float32Array([0.4, 0.2, 0.2, 0, 0, 0])
    levantarNegros(col)
    expect(Array.from(col).map((x) => +x.toFixed(3))).toEqual([0.4, 0.2, 0.2, 0.1, 0.05, 0.05])
  })
})
