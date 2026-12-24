/** How near a box on the road comes to the header's buttons on screen (the signs fade out before they cross them, review V8). */
import { Vector3, type Box3, type PerspectiveCamera } from 'three'

type Punto = readonly [number, number]
export type Rect = { left: number; right: number; top: number; bottom: number }

/** > 0 when `p` lies on the inner side of the edge a -> b of a polygon wound like the hull below. */
const giro = (a: Punto, b: Punto, p: Punto) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])

/** Convex hull (monotone chain). */
function casco(puntos: Punto[]): Punto[] {
  const orden = [...puntos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const media = (lista: Punto[]) => {
    const h: Punto[] = []
    for (const p of lista) {
      while (h.length > 1 && giro(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop()
      h.push(p)
    }
    return h.slice(0, -1)
  }
  return [...media(orden), ...media(orden.reverse())]
}

/** Distance between two convex polygons: 0 when they overlap. */
function separacion(a: Punto[], b: Punto[]) {
  const aparta = (x: Punto[], y: Punto[]) => x.some((p, i) => y.every((q) => giro(p, x[(i + 1) % x.length], q) < 0))
  if (!aparta(a, b) && !aparta(b, a)) return 0
  let d = Infinity
  for (const [x, y] of [[a, b], [b, a]]) x.forEach((p, i) => {
    const q = x[(i + 1) % x.length], dx = q[0] - p[0], dy = q[1] - p[1]
    for (const r of y) {
      const t = Math.min(1, Math.max(0, ((r[0] - p[0]) * dx + (r[1] - p[1]) * dy) / (dx * dx + dy * dy || 1)))
      d = Math.min(d, Math.hypot(r[0] - p[0] - t * dx, r[1] - p[1] - t * dy))
    }
  })
  return d
}

/** How far in pixels the on-screen outline of the box's part in front of the camera is from the nearest of `tapas`: 0 when they
 * overlap, Infinity when the box is all behind the camera. The box is cut at the near plane, so the distance changes smoothly while
 * a sign passes the camera. */
export function lejosDe(caja: Box3, cam: PerspectiveCamera, tapas: Rect[], ancho: number, alto: number) {
  const v = Array.from({ length: 8 }, (_, i) => new Vector3(i & 1 ? caja.max.x : caja.min.x, i & 2 ? caja.max.y : caja.min.y, i & 4 ? caja.max.z : caja.min.z)
    .applyMatrix4(cam.matrixWorldInverse))
  const delante = (p: Vector3) => p.z <= -cam.near
  const puntos = v.filter(delante)
  // where an edge (two corners one bit apart) crosses the near plane
  for (let i = 0; i < 8; i++) for (const j of [i | 1, i | 2, i | 4]) {
    if (j !== i && delante(v[i]) !== delante(v[j])) puntos.push(v[i].clone().lerp(v[j], (-cam.near - v[i].z) / (v[j].z - v[i].z)))
  }
  if (!puntos.length) return Infinity
  const contorno = casco(puntos.map((q) => {
    const p = q.clone().applyMatrix4(cam.projectionMatrix)
    return [(p.x + 1) * ancho / 2, (1 - p.y) * alto / 2] as const
  }))
  return Math.min(...tapas.map((t) => separacion(contorno, [[t.left, t.top], [t.right, t.top], [t.right, t.bottom], [t.left, t.bottom]])))
}
