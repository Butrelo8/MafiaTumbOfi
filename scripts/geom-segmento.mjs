// Distance between a segment and a triangle, shared by scripts/comprobar-riel-glb.ts (decoded GLB triangles, node) and
// scripts/probar-riel-scroll.mjs (posed skinned triangles, injected into the page: no imports, no exports in the injected text).
// Points are [x, y, z]; a triangle is { a, b, c }. Returns { d, s }: d = 0 when the segment crosses it (either side), s = the
// parameter along the segment of the nearest point.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norma = (a) => Math.hypot(a[0], a[1], a[2])

/** Closest distance between segments p1-q1 and p2-q2 (Ericson, Real-Time Collision Detection 5.1.9). */
function segSeg(p1, q1, p2, q2) {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r)
  let s, t
  const c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b
  const lim = (x) => Math.max(0, Math.min(1, x))
  if (a <= 1e-12 && e <= 1e-12) { s = t = 0 } else if (a <= 1e-12) { s = 0; t = lim(f / e) } else if (e <= 1e-12) { t = 0; s = lim(-c / a) } else {
    s = den > 1e-12 ? lim((b * f - c * e) / den) : 0
    t = (b * s + f) / e
    if (t < 0) { t = 0; s = lim(-c / a) } else if (t > 1) { t = 1; s = lim((b - c) / a) }
  }
  const x = [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s], y = [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t]
  return { d: norma(sub(x, y)), s }
}
/** Closest distance from point p to triangle abc (Ericson 5.1.5). */
function puntoTri(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a)
  const d1 = dot(ab, ap), d2 = dot(ac, ap)
  const q = (v) => norma(sub(p, v))
  if (d1 <= 0 && d2 <= 0) return q(a)
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp)
  if (d3 >= 0 && d4 <= d3) return q(b)
  const vc = d1 * d4 - d3 * d2
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return q([a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]) }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp)
  if (d6 >= 0 && d5 <= d6) return q(c)
  const vb = d5 * d2 - d1 * d6
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return q([a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]) }
  const va = d3 * d6 - d5 * d4
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return q([b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]) }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den
  return q([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w])
}
/** Segment p-q against triangle t. */
function segTri(p, q, t) {
  const e1 = sub(t.b, t.a), e2 = sub(t.c, t.a), d = sub(q, p), h = cross(d, e2), det = dot(e1, h)
  if (Math.abs(det) > 1e-14) {
    const f = 1 / det, s = sub(p, t.a), u = f * dot(s, h), w = f * dot(d, cross(s, e1)), tt = f * dot(e2, cross(s, e1))
    if (u >= 0 && u <= 1 && w >= 0 && u + w <= 1 && tt >= 0 && tt <= 1) return { d: 0, s: tt }
  }
  let mejor = { d: Math.min(puntoTri(p, t.a, t.b, t.c), puntoTri(q, t.a, t.b, t.c)), s: 0 }
  for (const [x, y] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
    const r = segSeg(p, q, x, y)
    if (r.d < mejor.d) mejor = r
  }
  return mejor
}
export { segTri }
