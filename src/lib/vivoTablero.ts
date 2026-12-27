/** Ticket 47: the G63's one black glass with its two 12.3-inch displays, drawn on a canvas and laid on `g63_pantalla`: the AMG
 * Supersport look (a central rev counter with the speed inside) beside the release on the media display. Drawn from the reference
 * notes of the ticket; no photo, star or AMG mark. Only the dial changes while the page runs: it has its own small texture. */
import { BufferAttribute, BufferGeometry, CanvasTexture, Matrix4, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector2, Vector3, Vector4, type Material, type Object3D } from 'three'
import type { Lectura } from './vivoMarcha'

export interface Datos { portada: CanvasImageSource; titulo: string; banda: string; hora: string }

const LETRA = 'Archivo, system-ui, sans-serif'
/** The drawing's own units: the glass is ANCHO_M wide, K canvas units per metre. */
const K = 2852
/** One 12.3" display, 8:3. */
const PW = 833, PH = 312
/** Where the two displays start and where the dial's centre sits, metres from the glass's left edge. The dial is off its real
 * place, towards the media display, so the camera sees it past the driver. */
const X_RELOJES = 0.06, X_MEDIA = 0.385, X_ESFERA = 0.318
/** The dial's radius and its centre's height in its display, canvas units. */
const R = 138, Y_ESFERA = 168
const rad = (g: number) => ((g - 90) * Math.PI) / 180 // degrees clockwise from 12 o'clock
type Ctx = CanvasRenderingContext2D

function texto(c: Ctx, s: string, x: number, y: number, px: number, color = '#f4f6fa', peso = 600, alinear: CanvasTextAlign = 'center', italica = false, max?: number) {
  c.font = `${italica ? 'italic ' : ''}${peso} ${px}px ${LETRA}`
  c.fillStyle = color
  c.textAlign = alinear
  c.textBaseline = 'middle'
  c.fillText(s, x, y, max)
}

function arco(c: Ctx, x: number, y: number, r: number, a: number, b: number, ancho: number, estilo: string | CanvasGradient) {
  c.beginPath()
  c.arc(x, y, r, rad(a), rad(b))
  c.lineWidth = ancho
  c.strokeStyle = estilo
  c.stroke()
}

function linea(c: Ctx, x0: number, y0: number, x1: number, y1: number, ancho: number, estilo: string | CanvasGradient) {
  c.beginPath()
  c.moveTo(x0, y0)
  c.lineTo(x1, y1)
  c.lineWidth = ancho
  c.strokeStyle = estilo
  c.stroke()
}

const polar = (x: number, y: number, r: number, g: number) => [x + r * Math.cos(rad(g)), y + r * Math.sin(rad(g))] as const

function barra(c: Ctx, x: number, y: number, ancho: number, lleno: number, rotulo: string) {
  texto(c, rotulo, x - 7, y, 13, '#c9ced8', 600, 'right', true)
  c.strokeStyle = '#8b919d'
  c.lineWidth = 1.4
  c.strokeRect(x, y - 5, ancho, 10)
  for (let i = 1; i < 8; i++) linea(c, x + (ancho * i) / 8, y - 5, x + (ancho * i) / 8, y + 5, 1, '#6b717c')
  c.fillStyle = '#e8454b'
  c.fillRect(x + 1.5, y - 3.5, ancho * lleno, 7)
}

/** The dial's rev scale: 0..8 over 260 degrees from 230. */
const angulo = (v: number) => 230 + (260 * v) / 8

/** AMG Supersport, the part that never changes: a mode grid, a night map, and the glow and face under the rev counter, which sits
 * at `x` in a display `ancho` wide. */
function supersport(c: Ctx, d: Datos, x: number, ancho: number) {
  const y = Y_ESFERA, r = R
  const lado = c.createLinearGradient(0, 0, ancho, 0)
  lado.addColorStop(0, '#05070c')
  lado.addColorStop(0.3, '#0b1730')
  lado.addColorStop(0.5, '#05070c')
  lado.addColorStop(0.7, '#0b1730')
  lado.addColorStop(1, '#05070c')
  c.fillStyle = lado
  c.fillRect(0, 0, ancho, PH)
  // left panel: gear strip, boost, drive mode grid
  texto(c, '18.0 °C', 130, 26, 17, '#e4e8ef', 400)
  ;['6', '7', '8', '9'].forEach((n, i) => texto(c, n, 76 + i * 36, 62, n === '8' ? 30 : 20, n === '8' ? '#ffc21a' : '#9aa3b5', 600, 'center', true))
  linea(c, 46, 84, 232, 84, 2, '#ffc21a')
  barra(c, 96, 112, 132, 0.2, 'BOOST')
  ;[['Motor', 'Comfort'], ['Caja', 'Auto'], ['Susp.', 'Comfort'], ['ESP', 'On']].forEach(([a, b], i) => {
    const cx = 40 + (i % 2) * 108, cy = 152 + Math.floor(i / 2) * 56
    linea(c, cx, cy - 16, cx + 96, cy - 16, 1, 'rgba(160,180,230,0.35)')
    texto(c, a, cx + 2, cy, 13, '#8f9ab2', 400, 'left')
    texto(c, b, cx + 2, cy + 19, 17, '#ffffff', 600, 'left', true)
  })
  // night map with the route
  const m0 = 270, m1 = x - r - 10, dx = (m0 + m1) / 2 - 690
  c.save()
  c.beginPath()
  c.rect(m0, 34, m1 - m0, 232)
  c.clip()
  c.fillStyle = '#0a1426'
  c.fillRect(m0, 30, m1 - m0, 240)
  c.translate(dx, 0)
  const calle = (p: number[], grosor: number, color: string) => {
    for (let i = 2; i < p.length; i += 2) linea(c, p[i - 2], p[i - 1], p[i], p[i + 1], grosor, color)
  }
  for (const p of [[540, 60, 850, 98], [540, 130, 700, 120, 850, 170], [540, 214, 850, 224], [600, 30, 622, 270], [756, 30, 726, 270], [540, 250, 680, 160, 800, 40]]) calle(p, 4, '#22385f')
  c.save()
  c.shadowColor = '#35c6ff'
  c.shadowBlur = 14
  calle([674, 272, 680, 196, 694, 140, 728, 92, 790, 46], 8, '#35c6ff')
  c.restore()
  c.beginPath()
  c.moveTo(678, 182)
  c.lineTo(692, 216)
  c.lineTo(678, 207)
  c.lineTo(664, 216)
  c.closePath()
  c.fillStyle = '#ffffff'
  c.fill()
  c.restore()
  texto(c, d.hora, (m0 + m1) / 2, 20, 17, '#e4e8ef', 400)
  texto(c, 'Autopista  ·  12 km', (m0 + m1) / 2, 284, 15, '#aab6cf', 400)
  // the rev counter: red glow outside
  const nucleo = c.createRadialGradient(x, y, 20, x, y, r)
  nucleo.addColorStop(0, '#05070c')
  nucleo.addColorStop(0.7, '#0c1a38')
  nucleo.addColorStop(1, '#1d3f86')
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.fillStyle = nucleo
  c.fill()
  c.save()
  c.shadowColor = '#ff1f2d'
  c.shadowBlur = 24
  arco(c, x, y, r + 2, angulo(0), angulo(8), 5, '#ff2835')
  c.restore()
}

/** What the rev counter reads, drawn over that face, all of it within R of the centre at 0, 0. */
function esfera(c: Ctx, l: Lectura) {
  const x = 0, y = 0, r = R
  arco(c, x, y, r - 8, angulo(0), angulo(l.rpm), 11, '#eef4ff')
  arco(c, x, y, r - 8, angulo(6.6), angulo(8), 11, '#d3242b')
  for (let i = 0; i <= 40; i++) {
    const [x0, y0] = polar(x, y, r - 15, angulo(i / 5)), [x1, y1] = polar(x, y, r - (i % 5 ? 21 : 27), angulo(i / 5))
    linea(c, x0, y0, x1, y1, i % 5 ? 1.5 : 3, i % 5 ? '#8fa6d6' : '#ffffff')
    if (i % 5 === 0) {
      const [tx, ty] = polar(x, y, r - 42, angulo(i / 5))
      texto(c, String(i / 5), tx, ty, 22, i / 5 >= 7 ? '#ff6068' : '#ffffff', 600, 'center', true)
    }
  }
  arco(c, x, y, 72, 0, 360, 2, 'rgba(150,185,255,0.55)')
  texto(c, 'km/h', x, y - 40, 15, '#aab6cf', 400)
  texto(c, String(l.kmh), x - 3, y - 2, 68, '#ffffff', 600, 'center', true)
  texto(c, 'R  N  D  P', x, y + 40, 17, '#8f9ab2', 600)
  texto(c, 'D', x + 9, y + 40, 19, '#ffc21a', 600)
  const [ax, ay] = polar(x, y, r - 2, angulo(l.rpm)), [bx, by] = polar(x, y, 76, angulo(l.rpm))
  linea(c, bx, by, ax, ay, 5, '#ff2b33')
  texto(c, 'x1000/min', x, y + 74, 13, '#aab6cf', 400, 'center', true)
}

/** The media display in the same dress: Sport+ header, red accent, the three round read-outs. */
function mediaSupersport(c: Ctx, d: Datos) {
  c.fillStyle = '#05060a'
  c.fillRect(0, 0, PW, PH)
  const suelo = c.createLinearGradient(0, 180, 0, PH)
  suelo.addColorStop(0, 'rgba(60,70,95,0)')
  suelo.addColorStop(1, 'rgba(60,70,95,0.45)')
  c.fillStyle = suelo
  c.fillRect(0, 180, PW, PH - 180)
  texto(c, 'Sport+', 26, 21, 24, '#ffffff', 600, 'left', true)
  linea(c, 26, 38, 118, 38, 3, '#e1262f')
  texto(c, d.hora, PW - 24, 20, 17, '#dfe3ea', 400, 'right')
  // two red and white kerbs running into the picture, one each side of the cover, as they flank the truck on the AMG drive page
  for (const [abajo, arriba] of [[12, 44], [308, 276]]) {
    for (let k = 0; k < 8; k++) {
      const a = k / 8, b = (k + 1) / 8
      linea(c, arriba + (abajo - arriba) * a, 50 + 228 * a, arriba + (abajo - arriba) * b, 50 + 228 * b, 4 + 9 * a, k % 2 ? '#e8ebf0' : '#c8161d')
    }
  }
  c.drawImage(d.portada, 56, 56, 208, 208)
  texto(c, d.titulo, 328, 96, 66, '#ffffff', 600, 'left', true, 484)
  texto(c, d.banda, 328, 154, 44, '#e9edf5', 600, 'left', true, 484)
  ;[[386, 'PS', 0.22], [524, 'Nm', 0.16], [662, 'BOOST', 0.2]].forEach(([x, n, v]) => {
    const cx = x as number, cy = 252
    arco(c, cx, cy, 50, 250, 470, 3, '#d5d9e0')
    for (let i = 0; i <= 10; i++) {
      const [x0, y0] = polar(cx, cy, 48, 250 + i * 22), [x1, y1] = polar(cx, cy, 40, 250 + i * 22)
      linea(c, x0, y0, x1, y1, 2, '#b9bfca')
    }
    const [ax, ay] = polar(cx, cy, 46, 250 + 220 * (v as number))
    linea(c, cx, cy, ax, ay, 3.5, '#ff2b33')
    texto(c, n as string, cx, cy + 22, 17, '#ffffff', 600, 'center', true)
  })
  c.fillStyle = '#e1262f'
  c.fillRect(PW - 62, PH - 44, 40, 26)
  texto(c, '↩', PW - 42, PH - 31, 20, '#ffffff', 600)
}

function rectRedondo(c: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
}

/** Draws the whole glass, `ancho` x `alto` metres, on `canvas`, and the dial on a small canvas of its own that covers `rect` of the
 * big one (texture coordinates: left, bottom, width, height). `pintar` redraws the small one. */
export function dibujarTablero(canvas: HTMLCanvasElement, d: Datos, ancho: number, alto: number, lectura: Lectura) {
  const W = ancho * K, H = alto * K, sx = canvas.width / W, sy = canvas.height / H, c = canvas.getContext('2d')!
  c.setTransform(sx, 0, 0, sy, 0, 0)
  c.fillStyle = '#030406'
  c.fillRect(0, 0, W, H)
  const y = (H - PH) / 2
  const pantalla = (x: number, pintar: () => void, largo = PW) => {
    c.save()
    rectRedondo(c, x * K, y, largo, PH, 8)
    c.fillStyle = '#07090d'
    c.fill()
    c.clip()
    c.translate(x * K, y)
    pintar()
    c.restore()
  }
  // the gauge display reaches into the gap, to 6 mm short of the media display
  const largo = (X_MEDIA - 0.006 - X_RELOJES) * K
  pantalla(X_RELOJES, () => supersport(c, d, (X_ESFERA - X_RELOJES) * K, largo), largo)
  pantalla(X_MEDIA, () => mediaSupersport(c, d))
  // the glass's polished edge, and the ambient strip under it
  c.lineWidth = 3
  c.strokeStyle = 'rgba(190,202,226,0.22)'
  rectRedondo(c, 2, 2, W - 4, H - 4, [20, 70, 70, 20])
  c.stroke()
  c.save()
  c.shadowColor = '#3d63ff'
  c.shadowBlur = 16
  linea(c, 30, H - 7, W - 80, H - 7, 4, '#b8202c')
  c.restore()

  const cx = X_ESFERA * K, cy = y + Y_ESFERA
  const x0 = Math.floor((cx - R) * sx), y0 = Math.floor((cy - R) * sy)
  const w = Math.ceil((cx + R) * sx) - x0, h = Math.ceil((cy + R) * sy) - y0
  const lienzo = (ancho: number, alto: number) => Object.assign(document.createElement('canvas'), { width: ancho, height: alto })
  const fondo = lienzo(w, h), viva = lienzo(w, h), v = viva.getContext('2d')!
  fondo.getContext('2d')!.drawImage(canvas, x0, y0, w, h, 0, 0, w, h)
  const pintar = (l: Lectura) => {
    v.setTransform(1, 0, 0, 1, 0, 0)
    v.drawImage(fondo, 0, 0)
    v.setTransform(sx, 0, 0, sy, cx * sx - x0, cy * sy - y0)
    esfera(v, l)
  }
  pintar(lectura)
  return { viva, pintar, rect: [x0 / canvas.width, 1 - (y0 + h) / canvas.height, w / canvas.width, h / canvas.height] as const }
}

/** The flat glass inside `g63_pantalla` (the mesh also holds a knob off the plane): its normal, axes and extent, in mesh space. */
export function planoDelCristal(pantalla: Mesh) {
  const pos = pantalla.geometry.getAttribute('position'), ix = pantalla.geometry.index
  const n = ix ? ix.count : pos.count
  const tris: { p: Vector3[]; n: Vector3; area: number }[] = []
  for (let t = 0; t < n; t += 3) {
    const p = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(pos, ix ? ix.getX(t + k) : t + k))
    const normal = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])), area = normal.length() / 2
    if (area > 0) tris.push({ p, n: normal.normalize(), area })
  }
  // the plane with the most area: depth buckets of 5 mm along the biggest triangle's normal
  const guia = tris.reduce((a, b) => (b.area > a.area ? b : a)).n.clone()
  const cubos = new Map<number, number>()
  for (const t of tris) {
    const k = Math.round(t.p[0].dot(guia) / 0.005)
    cubos.set(k, (cubos.get(k) ?? 0) + t.area)
  }
  const nivel = [...cubos].sort((a, b) => b[1] - a[1])[0][0]
  const cara = tris.filter((t) => Math.abs(t.p[0].dot(guia) / 0.005 - nivel) <= 1.5 && t.n.dot(guia) > 0.97)
  const normal = cara.reduce((s, t) => s.addScaledVector(t.n, t.area), new Vector3()).normalize()
  const u = new Vector3(0, 1, 0).cross(normal).normalize(), v = normal.clone().cross(u)
  const puntos = cara.flatMap((t) => t.p)
  const rango = (eje: Vector3) => [Math.min(...puntos.map((p) => p.dot(eje))), Math.max(...puntos.map((p) => p.dot(eje)))]
  const [u0, u1] = rango(u), [v0, v1] = rango(v)
  const fondo = puntos.reduce((s, p) => s + p.dot(normal), 0) / puntos.length
  return { u, v, normal, u0, u1, v0, v1, fondo }
}

/** A rounded sheet over the whole glass (the model's own has a notch cut where the driver hid it), 1.5 mm proud of it. */
export function geometriaTablero(pantalla: Mesh) {
  const g = planoDelCristal(pantalla), ancho = g.u1 - g.u0, alto = g.v1 - g.v0
  const borde: [number, number][] = []
  const esquina = (cx: number, cy: number, r: number, de: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = de + (i / 6) * (Math.PI / 2)
      borde.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
    }
  }
  const RD = 0.028, RI = 0.008
  esquina(ancho - RD, RD, RD, -Math.PI / 2)
  esquina(ancho - RD, alto - RD, RD, 0)
  esquina(RI, alto - RI, RI, Math.PI / 2)
  esquina(RI, RI, RI, Math.PI)
  const puntos: number[] = [], uvs: number[] = [], indices: number[] = []
  const poner = ([x, y]: [number, number]) => {
    const p = g.u.clone().multiplyScalar(g.u0 + x).addScaledVector(g.v, g.v0 + y).addScaledVector(g.normal, g.fondo + 0.0015)
    puntos.push(p.x, p.y, p.z)
    uvs.push(x / ancho, y / alto)
  }
  poner([ancho / 2, alto / 2])
  borde.forEach(poner)
  borde.forEach((_, i) => indices.push(0, 1 + i, 1 + ((i + 1) % borde.length)))
  const geometria = new BufferGeometry()
  geometria.setAttribute('position', new BufferAttribute(new Float32Array(puntos), 3))
  geometria.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometria.setIndex(indices)
  geometria.computeVertexNormals()
  return { geometria, ancho, alto }
}

/** The displays' own light on the dash at night, drawn inside the trim's shaders: no light, no mesh, no draw call. Just around the
 * glass the cabin's front light is taken down, and a soft cool spill (red under it, from the ambient strip) is added. `camion`'s
 * dash materials only, so faces, console and strawberry keep theirs. Call after every other patch is on them and before they
 * compile. */
export function derramarTablero(camion: Object3D, pantalla: Mesh) {
  const g = planoDelCristal(pantalla)
  // world -> the glass's frame: x from its left edge, y from its bottom, z out of it
  const enMalla = new Matrix4().makeBasis(g.u, g.v, g.normal)
    .setPosition(g.u.clone().multiplyScalar(g.u0).addScaledVector(g.v, g.v0).addScaledVector(g.normal, g.fondo)).invert()
  const uniformes = { uCristal: { value: new Matrix4() }, uCristalTam: { value: new Vector2(g.u1 - g.u0, g.v1 - g.v0) } }
  const seguir = () => { uniformes.uCristal.value.copy(pantalla.matrixWorld).invert().premultiply(enMalla) }
  pantalla.updateWorldMatrix(true, false)
  seguir()
  pantalla.onBeforeRender = seguir // the glass rides the truck's sway
  const materiales = new Set<Material>()
  camion.traverse((o) => {
    const m = (o as Mesh).material as Material | undefined
    if (m && !Array.isArray(m) && /^web_(aluminio|carbono|goma|pantalla|piel|plastico)/.test(m.name)) materiales.add(m)
  })
  for (const m of materiales) {
    const antes = m.onBeforeCompile, clave = m.customProgramCacheKey()
    const apagar = m.name === 'web_pantalla' ? 0.9 : 0.65 // the old panel's rim around the sheet goes almost black
    m.onBeforeCompile = (s, r) => {
      antes.call(m, s, r)
      Object.assign(s.uniforms, uniformes)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uCristal;\nvarying vec3 vCristal;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvCristal = (uCristal * modelMatrix * vec4(transformed, 1.0)).xyz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uCristalTam;\nvarying vec3 vCristal;')
        .replace('#include <opaque_fragment>', `{
    vec2 fuera = max(max(-vCristal.xy, vCristal.xy - uCristalTam), 0.0);
    float lejos = length(fuera), hondo = smoothstep(-0.2, -0.12, vCristal.z) * (1.0 - smoothstep(0.06, 0.1, vCristal.z));
    float encima = smoothstep(0.0, 0.02, vCristal.y - uCristalTam.y);
    // the glow takes the surface's own shading, so creases and edges show in it: light, not paint
    float forma = 0.35 + min(dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)) * 7.0, 1.3);
    outgoingLight *= 1.0 - ${apagar.toFixed(2)} * hondo * (1.0 - smoothstep(0.02, 0.11, lejos));
    vec3 fria = vec3(0.006, 0.014, 0.038) * exp(-lejos / 0.035) * (1.0 - 0.75 * encima);
    vec3 roja = vec3(0.04, 0.0015, 0.003) * exp(min(vCristal.y, 0.0) / 0.018) * step(vCristal.y, 0.0) * (1.0 - smoothstep(0.0, 0.05, fuera.x));
    outgoingLight += hondo * step(0.001, lejos) * forma * (fria + roja);
  }
  #include <opaque_fragment>`)
    }
    m.customProgramCacheKey = () => `derrame${apagar}` + clave
  }
}

/** Adds the glass to the screen mesh. The displays are its emissive light; the black sheet itself only reflects the night. */
export function crearTablero(pantalla: Mesh, datos: Datos, telefono: boolean, lectura: Lectura) {
  const { geometria, ancho, alto } = geometriaTablero(pantalla)
  const canvas = document.createElement('canvas')
  canvas.width = telefono ? 1536 : 2048
  canvas.height = Math.round((canvas.width * alto) / ancho)
  const dibujo = dibujarTablero(canvas, datos, ancho, alto, lectura)
  const textura = (lienzo: HTMLCanvasElement) => Object.assign(new CanvasTexture(lienzo), { colorSpace: SRGBColorSpace, anisotropy: 8 })
  const entera = textura(canvas), viva = textura(dibujo.viva)
  const material = new MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: entera, emissiveIntensity: 0.92, roughness: 0.16, metalness: 0, toneMapped: false })
  material.onBeforeCompile = (s) => {
    s.uniforms.uEsfera = { value: viva }
    s.uniforms.uRect = { value: new Vector4(...dibujo.rect) }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uEsfera;\nuniform vec4 uRect;')
      // sampled outside any branch, so the mip level is right up to the square's edge
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec2 uvE = (vEmissiveMapUv - uRect.xy) / uRect.zw;
  vec3 esferaE = texture2D(uEsfera, uvE).rgb;
  vec2 enE = step(vec2(0.0), uvE) * step(uvE, vec2(1.0));
  totalEmissiveRadiance = mix(totalEmissiveRadiance, emissive * esferaE, enE.x * enE.y);`)
      // the cab's lamps would flare on the sheet as white blobs: it reflects the night around it, faintly, not the lamps
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.0);\nreflectedLight.indirectSpecular *= 0.22;')
  }
  const malla = new Mesh(geometria, material)
  malla.name = 'tablero'
  malla.userData.solo = true
  malla.renderOrder = 3
  pantalla.add(malla)
  return {
    malla,
    pintar(l: Lectura) {
      dibujo.pintar(l)
      viva.needsUpdate = true
    },
  }
}
