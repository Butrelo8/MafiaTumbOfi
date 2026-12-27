// What repair A adds that texture files cannot carry, dropped into the running page by vivo-detalle-tomas.mjs (nothing is wired into
// the site). Reads window.__detalle = { parches: { <mesh>: flat [old xyz, new xyz, normal xyz] }, anillo: { centro, normal } }.
//   1. the repaired vertex positions and normals (blender/vivo_banda/detalle_malla.py), matched by position: desktop and phone files
//      order their vertices differently
//   2. a fine twill on Héctor's jacket, from bind-space position: relief, roughness and a faint tone on a desktop, tone alone on a
//      phone; it fades out where a thread would be under 3 px, so it cannot shimmer
//   3. the new lip ring: a bevelled hoop and bead, skinned to the head
//   4. the jacket's studs as small domes, built from 8 numbers each and skinned like the cloth under them
;(() => {
  const { parches, anillo, botones } = window.__detalle
  const escena = window.__vivo.escena, telefono = window.__vivo.telefono
  const informe = {}

  for (const [nombre, datos] of Object.entries(parches)) {
    const malla = escena.getObjectByName(nombre), pos = malla.geometry.attributes.position, nor = malla.geometry.attributes.normal
    const H = 0.001, rejilla = new Map(), clave = (x, y, z) => `${x},${y},${z}`
    for (let i = 0; i < datos.length; i += 9) {
      const k = clave(Math.floor(datos[i] / H), Math.floor(datos[i + 1] / H), Math.floor(datos[i + 2] / H))
      if (!rejilla.has(k)) rejilla.set(k, [])
      rejilla.get(k).push(i)
    }
    const P = new Float32Array(pos.count * 3), N = new Float32Array(pos.count * 3)
    let n = 0
    for (let v = 0; v < pos.count; v++) {
      const p = [pos.getX(v), pos.getY(v), pos.getZ(v)], c = p.map((x) => Math.floor(x / H))
      let mejor = -1, d = 0.0006
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) {
        for (const i of rejilla.get(clave(c[0] + a, c[1] + b, c[2] + e)) ?? []) {
          const x = Math.hypot(datos[i] - p[0], datos[i + 1] - p[1], datos[i + 2] - p[2])
          if (x < d) { d = x; mejor = i }
        }
      }
      // the manager on a desktop keeps its shipped (filtered) normals: the sculpt's turned the lid and brow edges into a saw
      const propia = nombre === 'manager_v5' && !telefono
      if (mejor >= 0) { n++; P.set(datos.slice(mejor + 3, mejor + 6), v * 3) } else P.set(p, v * 3)
      N.set(mejor >= 0 && !propia ? datos.slice(mejor + 6, mejor + 9) : [nor.getX(v), nor.getY(v), nor.getZ(v)], v * 3)
    }
    const Atr = malla.geometry.attributes.uv.constructor
    malla.geometry.setAttribute('position', new Atr(P, 3))
    malla.geometry.setAttribute('normal', new Atr(N, 3))
    informe[nombre] = n
  }

  const cuerpo = escena.getObjectByName('hector_v5'), g = cuerpo.geometry, huesos = cuerpo.skeleton.bones
  const Atr = g.attributes.uv.constructor

  // the old stud bumps go flat under their domes, or their stretched triangles bite into them
  {
    const pos = g.attributes.position, nor = g.attributes.normal
    let aplanados = 0
    for (let s = 0; s < botones.length; s += 8) {
      const c = botones.slice(s, s + 3), e = botones.slice(s + 3, s + 6), r = botones[s + 6]
      for (let v = 0; v < pos.count; v++) {
        const x = pos.getX(v) - c[0], y = pos.getY(v) - c[1], z = pos.getZ(v) - c[2]
        if (Math.abs(x) > 0.015 || Math.abs(y) > 0.015 || Math.abs(z) > 0.015) continue
        const h = x * e[0] + y * e[1] + z * e[2], t = Math.hypot(x - h * e[0], y - h * e[1], z - h * e[2])
        if (t > 1.5 * r || h < -0.0004 || h > 2.6 * r) continue
        const baja = h + 0.0004
        pos.setXYZ(v, pos.getX(v) - baja * e[0], pos.getY(v) - baja * e[1], pos.getZ(v) - baja * e[2])
        nor.setXYZ(v, e[0], e[1], e[2])
        aplanados++
      }
    }
    informe.aplanados = aplanados
  }

  // the twill: only the jacket's height band, only body vertices; the dark texels inside it are the cloth
  const fuera = huesos.map((h) => /(Head|HeadTop_End|Neck|Hand[A-Za-z]*\d?)(_\d+)?$/.test(h.name))
  const trama = new Float32Array(g.attributes.position.count)
  for (let v = 0; v < trama.length; v++) {
    const y = g.attributes.position.getY(v)
    let w = 0
    for (let j = 0; j < 4; j++) if (!fuera[g.attributes.skinIndex.getComponent(v, j)]) w += g.attributes.skinWeight.getComponent(v, j)
    trama[v] = y > 1.022 && y < 1.45 ? w : 0
  }
  g.setAttribute('trama', new Atr(trama, 1))
  const mat = cuerpo.material, antes = mat.onBeforeCompile, llave = mat.customProgramCacheKey()
  mat.onBeforeCompile = function (s, r) {
    antes.call(this, s, r)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float trama;\nvarying vec4 vTrama;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrama = vec4(position, trama);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vTrama;
vec2 tejido(float claro) { // x: the threads' height -1..1, y: how much of it this texel takes
  float u = dot(vTrama.xyz, vec3(0.62, 0.62, 0.48)) / 0.0036, v = dot(vTrama.xyz, vec3(-0.70, 0.70, 0.14)) / 0.0036;
  float h = 0.6 * sin(6.2832 * u) + 0.4 * sin(6.2832 * v);
  float pesa = vTrama.w * (1.0 - smoothstep(0.05, 0.12, claro)) * (1.0 - smoothstep(0.2, 0.34, max(fwidth(u), fwidth(v))));
  return vec2(h, pesa);
}`)
      // the thread is read off the texel, and laid on after the loader's own patches: a phone's floor under dark cloth would bury it
      .replace('#include <map_fragment>', `#include <map_fragment>
vec2 hilo = tejido(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= 1.0 + ${telefono ? '0.08' : '0.045'} * hilo.x * hilo.y;`)
    if (!telefono) s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor - 0.07 * hilo.x * hilo.y, 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ // bump from the height's screen derivatives (three's bumpmap, 0.12 mm deep)
  float alto = 0.00012 * hilo.x * hilo.y;
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
  vec3 r1 = cross(py, normal), r2 = cross(normal, px);
  float det = dot(px, r1);
  normal = normalize(abs(det) * normal - sign(det) * (dFdx(alto) * r1 + dFdy(alto) * r2));
}`)
  }
  mat.customProgramCacheKey = () => llave + 'trama'
  mat.needsUpdate = true

  // the ring, in the head's bind space
  const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l) }
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const suma = (...t) => [0, 1, 2].map((i) => t.reduce((s, [v, k]) => s + v[i] * k, 0))
  const n = unit(anillo.normal), lado = unit(cruz([0, 1, 0], n))
  const R = 0.0108, r = 0.0027
  // the hoop's plane: mostly facing out (so the hole reads from the front), turned a third toward the side, its top into the lip
  const eje = unit(suma([n, 0.82], [lado, -0.57]))
  const u = unit(cruz([0, 1, 0], eje)), arriba = unit(cruz(eje, u))
  const sube = unit(suma([arriba, 1], [n, -0.35]))
  const centro = suma([anillo.centro, 1], [n, 0.0042], [[0, 1, 0], -0.0062])
  const P = [], N = [], I = []
  const toro = (pasos, lados) => {
    const base = P.length / 3
    for (let i = 0; i <= pasos; i++) {
      const a = (i / pasos) * Math.PI * 2, rad = suma([u, Math.cos(a)], [sube, Math.sin(a)]), c = suma([centro, 1], [rad, R])
      for (let j = 0; j <= lados; j++) {
        const b = (j / lados) * Math.PI * 2, m = unit(suma([rad, Math.cos(b)], [eje, Math.sin(b)]))
        P.push(...suma([c, 1], [m, r])); N.push(...m)
      }
    }
    for (let i = 0; i < pasos; i++) for (let j = 0; j < lados; j++) {
      const a = base + i * (lados + 1) + j, b = a + lados + 1
      I.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const bola = (c, radio, pasos, lados) => {
    const base = P.length / 3
    for (let i = 0; i <= pasos; i++) for (let j = 0; j <= lados; j++) {
      const a = (i / pasos) * Math.PI, b = (j / lados) * Math.PI * 2
      const m = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]
      P.push(...suma([c, 1], [m, radio])); N.push(...m)
    }
    for (let i = 0; i < pasos; i++) for (let j = 0; j < lados; j++) {
      const a = base + i * (lados + 1) + j, b = a + lados + 1
      I.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  toro(32, 12)
  const ang = -1.05
  bola(suma([centro, 1], [u, R * Math.cos(ang)], [sube, R * Math.sin(ang)]), r * 1.45, 10, 14)

  const cabeza = huesos.findIndex((h) => /Head(_\d+)?$/.test(h.name))
  const num = P.length / 3
  const geo = new g.constructor()
  geo.setAttribute('position', new Atr(Float32Array.from(P), 3))
  geo.setAttribute('normal', new Atr(Float32Array.from(N), 3))
  geo.setAttribute('skinIndex', new Atr(Uint16Array.from({ length: num * 4 }, (_, i) => (i % 4 ? 0 : cabeza)), 4))
  geo.setAttribute('skinWeight', new Atr(Float32Array.from({ length: num * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4))
  geo.setIndex(I)
  let material
  if (telefono) { // the cast is unlit: the metal is painted per vertex (sky above, dark below, one hard highlight)
    const luz = unit([-0.25, 0.62, -0.75]), col = new Float32Array(num * 3)
    for (let v = 0; v < num; v++) {
      const m = N.slice(v * 3, v * 3 + 3), d = m[0] * luz[0] + m[1] * luz[1] + m[2] * luz[2]
      const tono = 0.07 + 0.5 * Math.max(0, d) ** 1.5 + 0.1 * Math.max(0, -m[1]) + 1.2 * Math.max(0, d) ** 24
      col.set([tono * 0.96, tono * 0.99, tono * 1.06], v * 3)
    }
    geo.setAttribute('color', new Atr(col, 3))
    material = new mat.constructor({ vertexColors: true })
  } else {
    material = new mat.constructor({ color: 0xe4e8ee, metalness: 1, roughness: 0.24, envMapIntensity: 4, emissive: 0x15181c })
  }
  const aro = new cuerpo.constructor(geo, material)
  aro.name = 'hector_aro'
  aro.frustumCulled = false
  cuerpo.parent.add(aro)
  aro.position.copy(cuerpo.position); aro.quaternion.copy(cuerpo.quaternion); aro.scale.copy(cuerpo.scale)
  aro.bind(cuerpo.skeleton, cuerpo.bindMatrix)
  informe.aro = { vertices: num, triangulos: I.length / 3 }
  // the studs: a low dome each (skirt, one ring, apex), sized to cover the old bump, carried by the nearest body vertex
  {
    const SEG = 10, n = botones.length / 8, pos = g.attributes.position
    const H = 0.012, rejilla = new Map(), celda = (p) => p.map((x) => Math.floor(x / H))
    for (let v = 0; v < pos.count; v++) {
      const k = celda([pos.getX(v), pos.getY(v), pos.getZ(v)]).join()
      if (!rejilla.has(k)) rejilla.set(k, [])
      rejilla.get(k).push(v)
    }
    const masCerca = (p) => {
      const c = celda(p)
      let mejor = 0, d = Infinity
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) for (const v of rejilla.get([c[0] + a, c[1] + b, c[2] + e].join()) ?? []) {
        const x = Math.hypot(pos.getX(v) - p[0], pos.getY(v) - p[1], pos.getZ(v) - p[2])
        if (x < d) { d = x; mejor = v }
      }
      return mejor
    }
    const porDomo = 2 * SEG + 1
    const P = new Float32Array(n * porDomo * 3), N = new Float32Array(n * porDomo * 3), C = new Float32Array(n * porDomo * 3)
    const J = new Uint16Array(n * porDomo * 4), W = new Float32Array(n * porDomo * 4), I = []
    const tono = [0.75, 0.74, 0.74] // the atlas's stud white, linear
    for (let s = 0; s < n; s++) {
      const b = botones.slice(s * 8, s * 8 + 8), c = b.slice(0, 3), eje = unit(b.slice(3, 6)), radio = b[6] * 1.12, alto = Math.max(b[7] + 0.0005, b[6] * 0.55)
      const x = unit(cruz(Math.abs(eje[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], eje)), y = cruz(eje, x)
      const base = s * porDomo, v0 = masCerca(c)
      const luz = telefono ? [0, 1, 2].map((k) => g.attributes.color.getComponent(v0, k)) : null
      const poner = (i, p, m) => {
        P.set(p, (base + i) * 3); N.set(m, (base + i) * 3)
        if (luz) { const arriba = 0.66 + 0.34 * Math.max(-0.6, Math.min(1, m[1] * 0.62 - m[2] * 0.78)); C.set([0, 1, 2].map((k) => luz[k] * (tono[k] + 0.03) * arriba), (base + i) * 3) }
        for (let k = 0; k < 4; k++) { J[(base + i) * 4 + k] = g.attributes.skinIndex.getComponent(v0, k); W[(base + i) * 4 + k] = g.attributes.skinWeight.getComponent(v0, k) }
      }
      for (let j = 0; j < SEG; j++) {
        const a = (j / SEG) * Math.PI * 2, rad = suma([x, Math.cos(a)], [y, Math.sin(a)])
        poner(j, suma([c, 1], [rad, radio], [eje, -0.0012]), unit(suma([rad, 1], [eje, 0.25])))
        poner(SEG + j, suma([c, 1], [rad, radio * 0.74], [eje, alto * 0.7]), unit(suma([rad, 0.72 / radio * alto], [eje, 0.7])))
        const k = (j + 1) % SEG
        I.push(base + j, base + k, base + SEG + j, base + k, base + SEG + k, base + SEG + j, base + SEG + j, base + SEG + k, base + 2 * SEG)
      }
      poner(2 * SEG, suma([c, 1], [eje, alto]), eje)
    }
    const geo = new g.constructor()
    geo.setAttribute('position', new Atr(P, 3)); geo.setAttribute('normal', new Atr(N, 3))
    geo.setAttribute('skinIndex', new Atr(J, 4)); geo.setAttribute('skinWeight', new Atr(W, 4))
    geo.setIndex(I)
    let material
    if (telefono) { geo.setAttribute('color', new Atr(C, 3)); material = new mat.constructor({ vertexColors: true }) }
    else {
      material = new mat.constructor({ color: 0xffffff, roughness: 0.36, metalness: 0 })
      material.onBeforeCompile = antes // the cab's own occlusion, as on the cloth
      material.customProgramCacheKey = () => llave + 'domo'
    }
    const domos = new cuerpo.constructor(geo, material)
    domos.name = 'hector_botones'
    domos.frustumCulled = false
    // the cast's light level changes with the stop: follow the body material's
    domos.onBeforeRender = () => { material.color.setRGB(...(telefono ? [1, 1, 1] : tono)).multiply(mat.color) }
    cuerpo.parent.add(domos)
    domos.position.copy(cuerpo.position); domos.quaternion.copy(cuerpo.quaternion); domos.scale.copy(cuerpo.scale)
    domos.bind(cuerpo.skeleton, cuerpo.bindMatrix)
    informe.botones = { domos: n, vertices: n * porDomo, triangulos: I.length / 3 }
  }
  window.__detalleHecho = informe
})()
