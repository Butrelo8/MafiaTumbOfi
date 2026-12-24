/**
 * Vertex normals from bilaterally filtered face normals (Zheng et al. 2011): each face takes the average of the faces around it,
 * weighted by distance and by how much their normals agree. The patchy shading of a generated head averages out; an eyelid or a
 * nostril, where the normals disagree by much, keeps its edge. No vertex moves. Self-contained on purpose: a capture script
 * injects it into the page with toString().
 *
 * pos: xyz per vertex, idx: triangles. sigmaR: how different two face normals may be and still mix (length of their difference).
 * Returns xyz per vertex; vertices at the same point (UV seams) share a normal unless their faces are more than 60 degrees apart.
 */
export function normalesFiltradas(pos, idx, { rondas = 20, sigmaR = 0.3 } = {}) {
  const nv = pos.length / 3, nf = idx.length / 3
  const de = new Int32Array(nv), mapa = new Map(), rep = []
  for (let i = 0; i < nv; i++) {
    const k = Math.round(pos[i * 3] * 1e5) + ',' + Math.round(pos[i * 3 + 1] * 1e5) + ',' + Math.round(pos[i * 3 + 2] * 1e5)
    let v = mapa.get(k)
    if (v === undefined) { mapa.set(k, (v = rep.length)); rep.push(i) }
    de[i] = v
  }
  const np = rep.length
  const cara = new Int32Array(nf * 3), centro = new Float32Array(nf * 3), area = new Float32Array(nf), angulo = new Float32Array(nf * 3)
  let n = new Float32Array(nf * 3), lado = 0
  const p = (v, c) => pos[rep[v] * 3 + c]
  for (let f = 0; f < nf; f++) {
    for (let k = 0; k < 3; k++) cara[f * 3 + k] = de[idx[f * 3 + k]]
    const a = cara[f * 3], b = cara[f * 3 + 1], c = cara[f * 3 + 2]
    const ux = p(b, 0) - p(a, 0), uy = p(b, 1) - p(a, 1), uz = p(b, 2) - p(a, 2)
    const vx = p(c, 0) - p(a, 0), vy = p(c, 1) - p(a, 1), vz = p(c, 2) - p(a, 2)
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z)
    area[f] = l / 2
    if (l > 0) { n[f * 3] = x / l; n[f * 3 + 1] = y / l; n[f * 3 + 2] = z / l }
    for (let q = 0; q < 3; q++) centro[f * 3 + q] = (p(a, q) + p(b, q) + p(c, q)) / 3
    lado += Math.hypot(ux, uy, uz)
    for (let k = 0; k < 3; k++) {
      const o = cara[f * 3 + k], s = cara[f * 3 + (k + 1) % 3], t = cara[f * 3 + (k + 2) % 3]
      const ex = p(s, 0) - p(o, 0), ey = p(s, 1) - p(o, 1), ez = p(s, 2) - p(o, 2), gx = p(t, 0) - p(o, 0), gy = p(t, 1) - p(o, 1), gz = p(t, 2) - p(o, 2)
      const le = Math.hypot(ex, ey, ez) * Math.hypot(gx, gy, gz)
      angulo[f * 3 + k] = le > 0 ? Math.acos(Math.max(-1, Math.min(1, (ex * gx + ey * gy + ez * gz) / le))) : 0
    }
  }
  lado /= nf

  // faces that share a point with each face, as one flat list
  const enPunto = Array.from({ length: np }, () => [])
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) enPunto[cara[f * 3 + k]].push(f)
  const ini = new Int32Array(nf + 1), lista = [], visto = new Int32Array(nf).fill(-1)
  for (let f = 0; f < nf; f++) {
    for (let k = 0; k < 3; k++) for (const g of enPunto[cara[f * 3 + k]]) if (visto[g] !== f) { visto[g] = f; lista.push(g) }
    ini[f + 1] = lista.length
  }
  const vec = Int32Array.from(lista), cerca = new Float32Array(vec.length), sc = 2 * lado * lado, sr = 2 * sigmaR * sigmaR
  for (let f = 0; f < nf; f++) {
    for (let j = ini[f]; j < ini[f + 1]; j++) {
      const g = vec[j], dx = centro[f * 3] - centro[g * 3], dy = centro[f * 3 + 1] - centro[g * 3 + 1], dz = centro[f * 3 + 2] - centro[g * 3 + 2]
      cerca[j] = area[g] * Math.exp(-(dx * dx + dy * dy + dz * dz) / sc)
    }
  }
  for (let r = 0; r < rondas; r++) {
    const m = new Float32Array(nf * 3)
    for (let f = 0; f < nf; f++) {
      const ax = n[f * 3], ay = n[f * 3 + 1], az = n[f * 3 + 2]
      let x = 0, y = 0, z = 0
      for (let j = ini[f]; j < ini[f + 1]; j++) {
        const g = vec[j] * 3, bx = n[g], by = n[g + 1], bz = n[g + 2]
        const w = cerca[j] * Math.exp(-((ax - bx) * (ax - bx) + (ay - by) * (ay - by) + (az - bz) * (az - bz)) / sr)
        x += w * bx; y += w * by; z += w * bz
      }
      const l = Math.hypot(x, y, z) || 1
      m[f * 3] = x / l; m[f * 3 + 1] = y / l; m[f * 3 + 2] = z / l
    }
    n = m
  }

  // per vertex of the mesh, not per point: an edge the mesh keeps hard (two vertices, two shadings) stays hard
  const suma = new Float32Array(nv * 3)
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) suma[idx[f * 3 + k] * 3 + q] += angulo[f * 3 + k] * n[f * 3 + q]
  const copias = Array.from({ length: np }, () => [])
  for (let i = 0; i < nv; i++) copias[de[i]].push(i)
  const sal = new Float32Array(nv * 3)
  const unidad = (i) => { const x = suma[i * 3], y = suma[i * 3 + 1], z = suma[i * 3 + 2], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l] }
  for (const grupo of copias) {
    const dir = grupo.map(unidad)
    grupo.forEach((i, a) => {
      let x = 0, y = 0, z = 0
      grupo.forEach((j, b) => {
        if (dir[a][0] * dir[b][0] + dir[a][1] * dir[b][1] + dir[a][2] * dir[b][2] < 0.5) return // more than 60 degrees apart
        x += suma[j * 3]; y += suma[j * 3 + 1]; z += suma[j * 3 + 2]
      })
      const l = Math.hypot(x, y, z) || 1
      sal[i * 3] = x / l; sal[i * 3 + 1] = y / l; sal[i * 3 + 2] = z / l
    })
  }
  return sal
}
