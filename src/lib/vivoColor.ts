import type { BufferGeometry, Material } from 'three'

export type Caja = { lo: [number, number, number]; hi: [number, number, number] }

/** Puts the vertex colour of the connected pieces whose box `negro` picks to black (alpha kept), so they draw as when the
 * static merge dropped the colour. Whole pieces only: a piece half black would fade across its triangles. */
export function apagarColor(g: BufferGeometry, negro: (caja: Caja) => boolean) {
  const pos = g.attributes.position, color = g.attributes.color, ind = g.index!
  const punto = new Map<string, number>(), de = new Int32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`
    if (!punto.has(k)) punto.set(k, punto.size)
    de[i] = punto.get(k)!
  }
  const padre = Int32Array.from({ length: punto.size }, (_, i) => i)
  const raiz = (i: number) => { while (padre[i] !== i) i = padre[i] = padre[padre[i]]; return i }
  for (let t = 0; t < ind.count; t += 3) {
    const a = raiz(de[ind.getX(t)])
    padre[raiz(de[ind.getX(t + 1)])] = a
    padre[raiz(de[ind.getX(t + 2)])] = a
  }
  const cajas = new Map<number, Caja>()
  for (let i = 0; i < pos.count; i++) {
    const r = raiz(de[i]), p = [pos.getX(i), pos.getY(i), pos.getZ(i)]
    let c = cajas.get(r)
    if (!c) cajas.set(r, (c = { lo: [...p] as Caja['lo'], hi: [...p] as Caja['hi'] }))
    for (let k = 0; k < 3; k++) { c.lo[k] = Math.min(c.lo[k], p[k]); c.hi[k] = Math.max(c.hi[k], p[k]) }
  }
  const fuera = new Map([...cajas].map(([r, c]) => [r, negro(c)]))
  for (let i = 0; i < pos.count; i++) if (fuera.get(raiz(de[i]))) color.setXYZ(i, 0, 0, 0)
}

/** Vertex colour that only shows while `uniforme` is 1: at 0 these materials draw as without it. The cabin's restored colour
 * stays off at stop 1 (its footwell has white trim poking through the carpet) and on from outside; the camera cuts between. */
export function colorSoloDesdeFuera(materiales: Iterable<Material>, uniforme: { value: number }) {
  for (const m of materiales) {
    const antes = m.onBeforeCompile, clave = m.customProgramCacheKey()
    m.onBeforeCompile = (s, r) => {
      antes.call(m, s, r)
      s.uniforms.uColorFuera = uniforme
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uColorFuera;')
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= uColorFuera;')
    }
    m.customProgramCacheKey = () => 'fuera' + clave
  }
}
