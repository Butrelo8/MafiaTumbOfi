// The name strip against the windshield the site ships (parada-cabina.glb, decoded with the page's own Draco decoder). The
// check here is its own: distance in the XY projection from each strip vertex to the windshield patch's boundary edges.
import { beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { asentarLetras, caraParabrisas, CENTRO, franjaEnParabrisas, FRANJA, type Punto, type Tri } from './vivoFranja'

const archivo = (r: string) => readFileSync(new URL(`../../public/vivo/${r}`, import.meta.url))

async function leer() {
  const mod = { exports: {} as unknown as () => Promise<any> }
  new Function('module', 'exports', 'require', '__dirname', archivo('draco/draco_decoder.js').toString())(mod, mod.exports, createRequire(import.meta.url), '.')
  const draco = await mod.exports()
  const glb = archivo('parada-cabina.glb'), largo = glb.readUInt32LE(12)
  const json = JSON.parse(glb.toString('utf8', 20, 20 + largo))
  const bin = glb.subarray(20 + largo + 8)
  const malla = (material: string) => {
    const nodos = json.nodes as any[]
    const i = nodos.findIndex((n) => n.mesh !== undefined && json.materials[json.meshes[n.mesh].primitives[0].material].name === material)
    const padre = nodos.find((n) => n.children?.includes(i))
    const t = [0, 1, 2].map((k) => (nodos[i].translation?.[k] ?? 0) + (padre?.translation?.[k] ?? 0))
    const ext = json.meshes[nodos[i].mesh].primitives[0].extensions.KHR_draco_mesh_compression
    const vista = json.bufferViews[ext.bufferView]
    const datos = new Int8Array(bin.subarray(vista.byteOffset ?? 0, (vista.byteOffset ?? 0) + vista.byteLength))
    const d = new draco.Decoder(), buf = new draco.DecoderBuffer(), g = new draco.Mesh()
    buf.Init(datos, datos.length)
    expect(d.DecodeBufferToMesh(buf, g).ok()).toBe(true)
    const pos = new draco.DracoFloat32Array()
    d.GetAttributeFloatForAllPoints(g, d.GetAttributeByUniqueId(g, ext.attributes.POSITION), pos)
    const puntos: Punto[] = Array.from({ length: g.num_points() }, (_, v) => [0, 1, 2].map((k) => pos.GetValue(v * 3 + k) + t[k]) as Punto)
    const cara = new draco.DracoInt32Array()
    const tris = Array.from({ length: g.num_faces() }, (_, f) => { d.GetFaceFromMesh(g, f, cara); return [0, 1, 2].map((k) => puntos[cara.GetValue(k)]) as Tri })
    return { puntos, tris }
  }
  return { vidrio: malla('web_vidrio').tris, plano: malla('pp_franja').puntos, letras: malla('pp_franja_letra').puntos }
}

type Segmento = [Punto, Punto]

function borde(tris: Tri[]) {
  const aristas = new Map<string, { n: number; s: Segmento }>()
  const k = (p: Punto) => p.map((v) => Math.round(v * 1e4)).join()
  for (const t of tris) for (let i = 0; i < 3; i++) {
    const a = t[i], b = t[(i + 1) % 3], id = [k(a), k(b)].sort().join('|')
    const e = aristas.get(id) ?? { n: 0, s: [a, b] as Segmento }
    e.n++; aristas.set(id, e)
  }
  return [...aristas.values()].filter((e) => e.n === 1).map((e) => e.s)
}

/** Distance in XY from p to the glass outline; negative outside the glass. */
function holgura(tris: Tri[], orilla: Segmento[], [x, y]: Punto) {
  const d = Math.min(...orilla.map(([a, b]) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy
    const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0
    return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)
  }))
  const dentro = tris.some(([a, b, c]) => {
    const s = [[a, b], [b, c], [c, a]].map(([p, q]) => Math.sign((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])))
    return !(s.includes(1) && s.includes(-1))
  })
  return dentro ? d : -d
}

/** The glass depth at (x, y) from the triangle holding it; NaN off the glass. */
function profundidad(tris: Tri[], x: number, y: number) {
  for (const [a, b, c] of tris) {
    const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if (Math.abs(det) < 1e-9) continue
    const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det
    const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return u * a[2] + v * b[2] + (1 - u - v) * c[2]
  }
  return NaN
}

let datos: Awaited<ReturnType<typeof leer>>, cara: Tri[], orilla: Segmento[]
beforeAll(async () => {
  datos = await leer()
  cara = caraParabrisas(datos.vidrio).map((i) => datos.vidrio[i])
  orilla = borde(cara)
})

describe('windshield name strip', () => {
  test('the plane shipped in the GLB sticks out of the glass (the check can fail)', () => {
    expect(Math.min(...datos.plano.map((p) => holgura(cara, orilla, p)))).toBeLessThan(-0.01)
  })

  // vinyl on the glass: absolute limits in metres, whatever FRANJA says (the owner saw a 20 mm gap and a 6-10 mm lift as "separated")
  test('the strip reaches the glass edge at the top and ends, centred, without spilling over', () => {
    const { pos } = franjaEnParabrisas(cara)
    const columnas = pos.length / 3 / (FRANJA.filas + 1)
    const v = Array.from({ length: pos.length / 3 }, (_, i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]] as Punto)
    for (const p of v) expect(holgura(cara, orilla, p)).toBeGreaterThan(-0.0005)
    // a strip, not a wedge: no vertex runs down the glass's slanted side (that hugs the outline too)
    const cima = Math.max(...cara.flat().map((p) => p[1]))
    for (const p of v) expect(p[1]).toBeGreaterThan(cima - FRANJA.alto - 0.06)
    const arriba = v.slice(0, columnas), izq = v.filter((_, i) => i % columnas === 0), der = v.filter((_, i) => i % columnas === columnas - 1)
    for (const p of [...arriba, ...izq, ...der]) expect(holgura(cara, orilla, p)).toBeLessThan(0.003)
    izq.forEach((p, f) => expect(Math.abs((p[0] + der[f][0]) / 2 - CENTRO)).toBeLessThan(0.01))
  })

  test('strip and lettering sit on the glass: in front of it everywhere, by 3 mm of depth at most', () => {
    const { pos, idx, medio } = franjaEnParabrisas(cara)
    const vertice = (i: number) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]] as Punto
    // inside the strip's triangles too, not only at its corners: a flat chord over curved glass dips behind it
    const pesos = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]]
    let menor = Infinity, mayor = -Infinity
    for (let t = 0; t < idx.length; t += 3) {
      const tri = [vertice(idx[t]), vertice(idx[t + 1]), vertice(idx[t + 2])]
      for (const w of pesos) {
        const [x, y, z] = [0, 1, 2].map((k) => w[0] * tri[0][k] + w[1] * tri[1][k] + w[2] * tri[2][k])
        const delante = profundidad(cara, x, y) - z // forward is -z
        if (Number.isFinite(delante)) { menor = Math.min(menor, delante); mayor = Math.max(mayor, delante) }
      }
    }
    expect(menor).toBeGreaterThan(0.0003)
    expect(mayor).toBeLessThan(0.003)
    const letras = asentarLetras(cara, Float32Array.from(datos.letras.flat()), medio)
    const tira = Array.from({ length: idx.length / 3 }, (_, t) => [0, 1, 2].map((k) => vertice(idx[t * 3 + k])) as Tri)
    for (let i = 0; i < letras.length; i += 3) {
      expect(profundidad(tira, letras[i], letras[i + 1]) - letras[i + 2]).toBeGreaterThan(0.0002) // over the strip, not under it
      expect(profundidad(cara, letras[i], letras[i + 1]) - letras[i + 2]).toBeLessThan(0.004)
    }
  })

  test('the lettering is centred inside the strip', () => {
    const { pos, medio } = franjaEnParabrisas(cara)
    const xs = Array.from(pos).filter((_, i) => i % 3 === 0)
    const l = asentarLetras(cara, Float32Array.from(datos.letras.flat()), medio)
    const lx = Array.from(l).filter((_, i) => i % 3 === 0), ly = Array.from(l).filter((_, i) => i % 3 === 1)
    expect(Math.abs((Math.min(...lx) + Math.max(...lx)) / 2 - CENTRO)).toBeLessThan(0.002)
    expect(Math.min(...lx)).toBeGreaterThan(Math.min(...xs) + 0.05)
    expect(Math.max(...lx)).toBeLessThan(Math.max(...xs) - 0.05)
    expect(Math.abs((Math.min(...ly) + Math.max(...ly)) / 2 - medio)).toBeLessThan(0.002)
    expect((Math.max(...ly) - Math.min(...ly))).toBeLessThan(FRANJA.alto * 0.75)
  })
})
