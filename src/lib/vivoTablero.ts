/** Ticket 47, not wired into the page: the G63's one black glass with its two 12.3-inch displays, drawn on a canvas and laid on
 * `g63_pantalla`. Looks to pick from: 'clasico' (two round dials), 'a-la-vista' (speedometer moved where the camera sees it),
 * 'supersport' (central rev counter). Drawn from the reference notes of the ticket; no photo, star or AMG mark. */
import { BufferAttribute, BufferGeometry, CanvasTexture, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3 } from 'three'

export type Aspecto = 'clasico' | 'a-la-vista' | 'supersport'
export interface Datos { portada: CanvasImageSource; titulo: string; banda: string; kmh: number; rpm: number; hora: string }

const LETRA = 'Archivo, system-ui, sans-serif'
/** The drawing's own units: the glass is ANCHO_M wide, K canvas units per metre. */
const K = 2852
/** One 12.3" display, 8:3. */
const PW = 833, PH = 312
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

function carbono() {
  const t = document.createElement('canvas')
  t.width = t.height = 8
  const c = t.getContext('2d')!
  c.fillStyle = '#17191d'
  c.fillRect(0, 0, 8, 8)
  c.fillStyle = '#34373d'
  c.fillRect(0, 0, 4, 4)
  c.fillRect(4, 4, 4, 4)
  return t
}

interface Esfera { x: number; y: number; r: number; max: number; paso: number; menores: number; valor: number; unidad: string; rojoDesde?: number; grande?: number }

/** A Classic dial: chrome ring, silver-grey face, carbon centre, red needle, about 260 degrees of sweep. */
function esfera(c: Ctx, e: Esfera) {
  const { x, y, r } = e, DE = 230, BARRIDO = 260, ang = (v: number) => DE + (BARRIDO * v) / e.max
  const cara = c.createRadialGradient(x, y, r * 0.55, x, y, r)
  cara.addColorStop(0, '#0e1014')
  cara.addColorStop(0.75, '#22262e')
  cara.addColorStop(1, '#12141a')
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.fillStyle = cara
  c.fill()
  const brillo = c.createLinearGradient(x - r, y - r, x + r * 0.3, y + r * 0.3)
  brillo.addColorStop(0, 'rgba(190,200,220,0.20)')
  brillo.addColorStop(0.55, 'rgba(190,200,220,0.04)')
  brillo.addColorStop(0.56, 'rgba(0,0,0,0)')
  c.fillStyle = brillo
  c.fill()
  const cromo = c.createLinearGradient(x, y - r, x, y + r)
  cromo.addColorStop(0, '#f2f4f8')
  cromo.addColorStop(0.45, '#8d939f')
  cromo.addColorStop(0.75, '#d5d9e0')
  cromo.addColorStop(1, '#5b606b')
  arco(c, x, y, r - 2, 0, 360, 4, cromo)
  if (e.rojoDesde !== undefined) arco(c, x, y, r - 8, ang(e.rojoDesde), ang(e.max), 6, '#c8161d')
  const n = Math.round(e.max / e.paso) * e.menores
  for (let i = 0; i <= n; i++) {
    const v = (e.max * i) / n, mayor = i % e.menores === 0
    const [x0, y0] = polar(x, y, r - 6, ang(v)), [x1, y1] = polar(x, y, r - (mayor ? 19 : 12), ang(v))
    linea(c, x0, y0, x1, y1, mayor ? 3.4 : 1.6, mayor ? '#ffffff' : '#b9bfca')
    if (mayor) {
      const [tx, ty] = polar(x, y, r - 34, ang(v))
      texto(c, String(Math.round(v)), tx, ty, e.grande ?? 18, '#f4f6fa', 600, 'center', true)
    }
  }
  const disco = r * 0.56
  c.beginPath()
  c.arc(x, y, disco, 0, 7)
  c.fillStyle = c.createPattern(carbono(), 'repeat')!
  c.fill()
  arco(c, x, y, disco, 0, 360, 2.5, '#787e89')
  texto(c, e.unidad, x, y - disco * 0.55, 15, '#cfd4dd', 600, 'center', true)
  aguja(c, x, y, r - 10, ang(e.valor))
}

function aguja(c: Ctx, x: number, y: number, largo: number, g: number) {
  const [px, py] = polar(x, y, largo, g), [ax, ay] = polar(x, y, 5, g + 90), [bx, by] = polar(x, y, 5, g - 90)
  c.save()
  c.shadowColor = 'rgba(255,30,40,0.85)'
  c.shadowBlur = 12
  c.beginPath()
  c.moveTo(ax, ay)
  c.lineTo(px, py)
  c.lineTo(bx, by)
  c.closePath()
  c.fillStyle = '#ff2b33'
  c.fill()
  c.restore()
  c.beginPath()
  c.arc(x, y, 13, 0, 7)
  c.fillStyle = '#20232a'
  c.fill()
  arco(c, x, y, 13, 0, 360, 3, '#c6cbd3')
}

function barra(c: Ctx, x: number, y: number, ancho: number, lleno: number, rotulo: string) {
  texto(c, rotulo, x - 7, y, 13, '#c9ced8', 600, 'right', true)
  c.strokeStyle = '#8b919d'
  c.lineWidth = 1.4
  c.strokeRect(x, y - 5, ancho, 10)
  for (let i = 1; i < 8; i++) linea(c, x + (ancho * i) / 8, y - 5, x + (ancho * i) / 8, y + 5, 1, '#6b717c')
  c.fillStyle = '#e8454b'
  c.fillRect(x + 1.5, y - 3.5, ancho * lleno, 7)
}

/** The light floor the real cluster draws under its centre column. */
function piso(c: Ctx, x: number, y: number, ancho: number) {
  const g = c.createLinearGradient(0, y - 34, 0, y + 6)
  g.addColorStop(0, 'rgba(150,165,190,0)')
  g.addColorStop(0.85, 'rgba(176,190,214,0.34)')
  g.addColorStop(1, 'rgba(150,165,190,0)')
  c.fillStyle = g
  c.fillRect(x, y - 34, ancho, 40)
}

function relojes(c: Ctx, d: Datos) {
  const R = 146, cy = PH / 2 + 2, izq = 168, der = PW - 168, medio = PW / 2
  esfera(c, { x: izq, y: cy, r: R, max: 320, paso: 40, menores: 4, valor: d.kmh, unidad: 'km/h' })
  esfera(c, { x: der, y: cy, r: R, max: 8, paso: 1, menores: 5, valor: d.rpm, unidad: 'x1000/min', rojoDesde: 6.6, grande: 22 })
  texto(c, 'D', izq, cy + 46, 26, '#ffffff', 600)
  texto(c, 'V8', der, cy + 48, 17, '#d5d9e0', 600, 'center', true)
  columna(c, d, medio)
  texto(c, '● ≡D', PW - 26, 292, 15, '#35d46a', 600, 'right')
}

function columna(c: Ctx, d: Datos, medio: number) {
  texto(c, '18 °C', medio - 92, 22, 17, '#dfe3ea', 400, 'left')
  texto(c, d.hora, medio + 92, 22, 17, '#dfe3ea', 400, 'right')
  linea(c, medio - 96, 40, medio + 96, 40, 1.5, 'rgba(230,236,246,0.7)')
  texto(c, String(d.kmh), medio - 4, 82, 58, '#ffffff', 600, 'center', true)
  texto(c, 'km/h', medio + 38, 94, 17, '#dfe3ea', 400, 'left', true)
  linea(c, medio - 82, 120, medio + 82, 120, 2, '#d3242b')
  barra(c, medio - 44, 156, 122, 0.18, 'BOOST')
  barra(c, medio - 44, 192, 122, 0.22, 'PS')
  barra(c, medio - 44, 216, 122, 0.14, 'Nm')
  piso(c, medio - 104, 262, 208)
  texto(c, '24 318 km', medio, 290, 15, '#c9ced8', 400)
}

function franjaClima(c: Ctx, acento: string) {
  linea(c, 18, PH - 34, PW - 18, PH - 34, 1, 'rgba(200,210,230,0.28)')
  texto(c, '21.5 °C', 46, PH - 17, 17, '#cfd5df', 400, 'left')
  texto(c, 'A/C   AUTO', PW / 2, PH - 17, 15, '#8f98a8', 600)
  texto(c, '21.5 °C', PW - 46, PH - 17, 17, '#cfd5df', 400, 'right')
  c.fillStyle = acento
  c.fillRect(PW / 2 - 24, PH - 5, 48, 3)
}

/** The media display with the release: what the stop is for. */
function media(c: Ctx, d: Datos) {
  const fondo = c.createRadialGradient(PW * 0.62, PH * 0.5, 40, PW * 0.62, PH * 0.5, 460)
  fondo.addColorStop(0, '#141a26')
  fondo.addColorStop(1, '#07090d')
  c.fillStyle = fondo
  c.fillRect(0, 0, PW, PH)
  texto(c, d.hora, 24, 20, 17, '#dfe3ea', 400, 'left')
  texto(c, 'Multimedia', PW / 2, 20, 17, '#aab2c2', 400)
  texto(c, '4G  ●', PW - 24, 20, 15, '#6fd0e8', 600, 'right')
  linea(c, 18, 38, PW - 18, 38, 1.2, 'rgba(220,228,244,0.45)')
  c.drawImage(d.portada, 26, 48, 222, 222)
  texto(c, d.titulo, 274, 108, 68, '#ffffff', 600, 'left', false, 532)
  texto(c, d.banda, 274, 168, 44, '#e9edf5', 600, 'left', false, 532)
  texto(c, 'Sencillo', 274, 214, 22, '#8f98a8', 400, 'left')
  c.fillStyle = '#323949'
  c.fillRect(274, 250, 520, 5)
  c.fillStyle = '#4cb4ff'
  c.fillRect(274, 250, 196, 5)
  c.beginPath()
  c.arc(470, 252.5, 8, 0, 7)
  c.fillStyle = '#ffffff'
  c.fill()
  franjaClima(c, '#4cb4ff')
}

/** AMG Supersport: one big rev counter with the speed inside, a mode grid and a night map. Faithful: grid, dial, map. Moved (the
 * dial at `x`, where the camera sees it): grid, map, dial. */
function supersport(c: Ctx, d: Datos, x = PW / 2, ancho = PW) {
  const y = 168, r = 138, movido = x !== PW / 2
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
  const m0 = movido ? 270 : x + r + 8, m1 = movido ? x - r - 10 : ancho - 18, dx = (m0 + m1) / 2 - 690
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
  // the rev counter: red glow outside, 0..8 over 260 degrees
  const DE = 230, ang = (v: number) => DE + (260 * v) / 8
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
  arco(c, x, y, r + 2, ang(0), ang(8), 5, '#ff2835')
  c.restore()
  arco(c, x, y, r - 8, ang(0), ang(d.rpm), 11, '#eef4ff')
  arco(c, x, y, r - 8, ang(6.6), ang(8), 11, '#d3242b')
  for (let i = 0; i <= 40; i++) {
    const [x0, y0] = polar(x, y, r - 15, ang(i / 5)), [x1, y1] = polar(x, y, r - (i % 5 ? 21 : 27), ang(i / 5))
    linea(c, x0, y0, x1, y1, i % 5 ? 1.5 : 3, i % 5 ? '#8fa6d6' : '#ffffff')
    if (i % 5 === 0) {
      const [tx, ty] = polar(x, y, r - 42, ang(i / 5))
      texto(c, String(i / 5), tx, ty, 22, i / 5 >= 7 ? '#ff6068' : '#ffffff', 600, 'center', true)
    }
  }
  arco(c, x, y, 72, 0, 360, 2, 'rgba(150,185,255,0.55)')
  texto(c, 'km/h', x, y - 40, 15, '#aab6cf', 400)
  texto(c, String(d.kmh), x - 3, y - 2, 68, '#ffffff', 600, 'center', true)
  texto(c, 'R  N  D  P', x, y + 40, 17, '#8f9ab2', 600)
  texto(c, 'D', x + 9, y + 40, 19, '#ffc21a', 600)
  const [ax, ay] = polar(x, y, r - 2, ang(d.rpm)), [bx, by] = polar(x, y, 76, ang(d.rpm))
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

/** 'a-la-vista': what the camera sees of the gauge side starts at its right end, so the speedometer sits there, large, and the rev
 * counter takes the hidden left. */
function relojesALaVista(c: Ctx, d: Datos, velo: number) {
  const cy = PH / 2 + 2, cuenta = 150
  esfera(c, { x: cuenta, y: cy, r: 140, max: 8, paso: 1, menores: 5, valor: d.rpm, unidad: 'x1000/min', rojoDesde: 6.6, grande: 22 })
  columna(c, d, (cuenta + velo) / 2 - 6)
  esfera(c, { x: velo, y: cy, r: 153, max: 240, paso: 40, menores: 4, valor: d.kmh, unidad: 'km/h', grande: 24 })
  // the digital speed in the dial itself, where the carbon disc is
  c.beginPath()
  c.arc(velo, cy + 34, 46, 0, 7)
  c.fillStyle = 'rgba(7,9,13,0.9)'
  c.fill()
  texto(c, String(d.kmh), velo - 2, cy + 34, 60, '#ffffff', 600, 'center', true)
}

function rectRedondo(c: Ctx, x: number, y: number, w: number, h: number, r: number | number[]) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
}

export interface Plano { ancho: number; alto: number; x1: number; x2: number; corte: number }

/** Draws the whole glass. `ancho` x `alto` in metres; x1 and x2 are where the gauge and media displays start, `corte` where a
 * moved dial's centre goes, 0 for none (all in metres from the glass's left edge). */
export function dibujarTablero(canvas: HTMLCanvasElement, aspecto: Aspecto, d: Datos, p: Plano) {
  const W = p.ancho * K, H = p.alto * K, c = canvas.getContext('2d')!
  c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)
  c.fillStyle = '#030406'
  c.fillRect(0, 0, W, H)
  const y = (H - PH) / 2
  const pantalla = (x: number, pintar: () => void, ancho = PW) => {
    c.save()
    rectRedondo(c, x * K, y, ancho, PH, 8)
    c.fillStyle = '#07090d'
    c.fill()
    c.clip()
    c.translate(x * K, y)
    pintar()
    c.restore()
  }
  // a moved dial reaches into the gap between the displays, to 6 mm short of the media screen
  const largo = (p.x2 - 0.006 - p.x1) * K, corte = (p.corte - p.x1) * K
  if (aspecto === 'a-la-vista') pantalla(p.x1, () => relojesALaVista(c, d, corte), largo)
  else if (aspecto === 'supersport' && p.corte) pantalla(p.x1, () => supersport(c, d, corte, largo), largo)
  else pantalla(p.x1, () => (aspecto === 'supersport' ? supersport(c, d) : relojes(c, d)))
  pantalla(p.x2, () => (aspecto === 'supersport' ? mediaSupersport(c, d) : media(c, d)))
  // the glass's polished edge, and the ambient strip under it
  c.lineWidth = 3
  c.strokeStyle = 'rgba(190,202,226,0.22)'
  rectRedondo(c, 2, 2, W - 4, H - 4, [20, 70, 70, 20])
  c.stroke()
  c.save()
  c.shadowColor = '#3d63ff'
  c.shadowBlur = 16
  linea(c, 30, H - 7, W - 80, H - 7, 4, aspecto === 'supersport' ? '#b8202c' : '#3558e8')
  c.restore()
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

/** Adds the glass to the screen mesh. The displays are its emissive light; the black sheet itself only reflects the night. */
export function crearTablero(pantalla: Mesh, aspecto: Aspecto, datos: Datos, telefono: boolean, corte = aspecto === 'a-la-vista' ? 0.322 : 0) {
  const { geometria, ancho, alto } = geometriaTablero(pantalla)
  const canvas = document.createElement('canvas')
  canvas.width = telefono ? 1536 : 2048
  canvas.height = Math.round((canvas.width * alto) / ancho)
  const plano: Plano = { ancho, alto, x1: 0.06, x2: 0.385, corte }
  dibujarTablero(canvas, aspecto, datos, plano)
  const textura = new CanvasTexture(canvas)
  textura.colorSpace = SRGBColorSpace
  textura.anisotropy = 8
  const material = new MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: textura, emissiveIntensity: 0.92, roughness: 0.16, metalness: 0, toneMapped: false })
  const malla = new Mesh(geometria, material)
  // the cab's lamps would flare on the sheet as white blobs: it reflects the night around it, faintly, not the lamps
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.0);\nreflectedLight.indirectSpecular *= 0.22;')
  }
  malla.name = 'tablero'
  malla.userData.solo = true
  malla.renderOrder = 3
  pantalla.add(malla)
  return malla
}
