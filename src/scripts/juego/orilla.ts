// The land beside the game's road: the slice's tramos, built once from lib/juegoOrilla's places, moved and hidden as the road
// goes by, and the one picture they are all drawn over (lib/juegoMallas's ATLAS).
import { CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, SRGBColorSpace } from 'three'
import { adornos, inicioTramo, TRAMOS } from '../../lib/juegoOrilla'
import { ATLAS, mallasTramo } from '../../lib/juegoMallas'

/** Set when the script is bundled (pages/juego/juego.js.ts): the flat grey view. */
declare const GRIS: boolean

type Trazo = CanvasRenderingContext2D
/** A stretch of stained concrete in the picture's place [x, y, w, h]; `r` draws from a fixed seed. */
function hormigon(g: Trazo, [x, y, w, h]: readonly number[], r: () => number) {
  g.save()
  g.beginPath(); g.rect(x, y, w, h); g.clip()
  g.fillStyle = '#8b8a85'; g.fillRect(x, y, w, h)
  // broad patches, then grain
  for (let k = 0; k < (w * h) / 2600; k++) {
    const cx = x + r() * w, cy = y + r() * h, radio = 14 + r() * 40, tono = r() < 0.5 ? '40,36,30' : '190,184,170'
    const m = g.createRadialGradient(cx, cy, 0, cx, cy, radio)
    m.addColorStop(0, `rgba(${tono},${0.12 + r() * 0.2})`); m.addColorStop(1, `rgba(${tono},0)`)
    g.fillStyle = m; g.fillRect(cx - radio, cy - radio, radio * 2, radio * 2)
  }
  for (let k = 0; k < (w * h) / 30; k++) {
    g.fillStyle = r() < 0.6 ? 'rgba(25,24,22,0.2)' : 'rgba(208,206,200,0.18)'
    g.fillRect(x + r() * w, y + r() * h, 1 + r() * 1.6, 1 + r() * 1.6)
  }
  // water stains running down from the top
  for (let k = 0; k < w / 18; k++) {
    const cx = x + r() * w, largo = h * (0.2 + r() * 0.7), ancho = 2 + r() * 11
    const m = g.createLinearGradient(0, y, 0, y + largo)
    m.addColorStop(0, `rgba(30,26,20,${0.25 + r() * 0.35})`); m.addColorStop(1, 'rgba(30,26,20,0)')
    g.fillStyle = m; g.fillRect(cx, y, ancho, largo)
  }
  // cracks
  g.strokeStyle = 'rgba(20,18,14,0.6)'; g.lineWidth = 1.5
  for (let k = 0; k < 3; k++) {
    let cx = x + r() * w, cy = y + r() * h * 0.6
    g.beginPath(); g.moveTo(cx, cy)
    for (let j = 0; j < 6; j++) g.lineTo((cx += (r() - 0.5) * 22), (cy += 4 + r() * 12))
    g.stroke()
  }
  g.restore()
}

/** The one picture: white for every plain face, the two boards, and the overpass's concrete. */
function atlas() {
  const c = Object.assign(document.createElement('canvas'), { width: ATLAS.lado, height: ATLAS.lado })
  const g = c.getContext('2d')!
  // its own draws: the game's chance is left alone
  let semilla = 41
  const r = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647

  const [bx, by, bw, bh] = ATLAS.blanco
  g.fillStyle = '#fff'; g.fillRect(bx, by, bw, bh)

  const [liso, pintado] = ATLAS.canto
  for (const foto of [liso, pintado]) {
    const [x, y, w, h] = foto
    hormigon(g, foto, r)
    // the joint between two pours
    g.fillStyle = 'rgba(15,13,10,0.75)'; g.fillRect(x, y, 5, h)
    g.fillStyle = 'rgba(220,212,196,0.35)'; g.fillRect(x + 5, y, 2, h)
    g.fillStyle = 'rgba(15,13,10,0.25)'; g.fillRect(x, y + h * 0.62, w, 2)
  }
  // old paint over the second: blots and sweeps, nothing that reads as a word
  const [px, py, pw, ph] = pintado
  g.save()
  g.beginPath(); g.rect(px, py, pw, ph); g.clip()
  for (const [k, tono] of ['#2f9a94', '#b3456f', '#c8922f', '#4d63b0', '#2f9a94'].entries()) {
    const cx = px + 70 + k * 82 + r() * 30, cy = py + ph * (0.3 + 0.4 * r())
    g.globalAlpha = 0.75
    g.fillStyle = tono
    g.beginPath()
    for (let j = 0; j <= 9; j++) {
      const t = (j / 9) * 2 * Math.PI, radio = 24 + r() * 36
      g[j ? 'lineTo' : 'moveTo'](cx + Math.cos(t) * radio * 1.3, cy + Math.sin(t) * radio * 0.8)
    }
    g.fill()
    g.globalAlpha = 0.85
    g.strokeStyle = k % 2 ? '#e6ddc8' : '#1b1a1a'
    g.lineWidth = 7
    g.beginPath()
    g.moveTo(cx - 40, cy + 26 * (r() - 0.5))
    g.bezierCurveTo(cx - 10, cy - 60 * r(), cx + 10, cy + 60 * r(), cx + 46, cy - 24 * r())
    g.stroke()
  }
  g.restore()

  const pilar = ATLAS.pilar, [qx, qy, qw, qh] = pilar
  hormigon(g, pilar, r)
  // the splash and dirt at its foot
  const pie = g.createLinearGradient(0, qy + qh - 130, 0, qy + qh)
  pie.addColorStop(0, 'rgba(70,48,28,0)'); pie.addColorStop(1, 'rgba(70,48,28,0.85)')
  g.fillStyle = pie; g.fillRect(qx, qy + qh - 130, qw, 130)
  for (let k = 0; k < 140; k++) {
    g.fillStyle = `rgba(45,31,18,${0.3 + r() * 0.5})`
    g.beginPath(); g.arc(qx + r() * qw, qy + qh - r() * r() * 150, 1 + r() * 4, 0, 7); g.fill()
  }

  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#1c6b47'; g.fillRect(0, 0, 120, 200)
  g.fillStyle = '#086047'; g.fillRect(120, 0, 520, 200)
  g.strokeStyle = '#d4dfd1'; g.lineWidth = 5
  g.strokeRect(6, 10, 84, 180)
  g.beginPath(); g.roundRect(128, 8, 464, 184, 16); g.stroke()
  g.fillStyle = '#d4dfd1'; g.font = '700 30px system-ui, sans-serif'
  g.fillText('km', 48, 40)
  g.font = '800 52px system-ui, sans-serif'
  ;['2', '4', '0'].forEach((d, i) => g.fillText(d, 48, 82 + i * 42))
  g.font = '800 58px system-ui, sans-serif'
  g.fillText('MEXICO', 282, 66, 270)
  g.fillText('VERACRUZ', 282, 136, 270)
  // the arrow straight on
  g.beginPath()
  for (const [i, [x, y]] of [[456, 40], [488, 84], [468, 84], [468, 160], [444, 160], [444, 84], [424, 84]].entries()) g[i ? 'lineTo' : 'moveTo'](x, y)
  g.fill()
  // the federal highway's shield
  g.beginPath()
  g.moveTo(510, 62); g.lineTo(574, 62); g.lineTo(574, 108); g.quadraticCurveTo(570, 138, 542, 148); g.quadraticCurveTo(514, 138, 510, 108)
  g.closePath(); g.fill()
  g.fillStyle = '#15201b'; g.font = '700 13px system-ui, sans-serif'
  g.fillText('MEXICO', 542, 76)
  g.font = '800 34px system-ui, sans-serif'
  g.fillText('180', 542, 108, 56)
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, anisotropy: 8 })
}

export function crearOrilla() {
  const grupo = new Group()
  const solido = new MeshBasicMaterial({ map: atlas(), vertexColors: true, side: DoubleSide, toneMapped: false, fog: !GRIS })
  const sombra = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, forceSinglePass: true })
  const tramos = Array.from({ length: TRAMOS }, (_, i) => {
    const t = new Group()
    const m = mallasTramo(i, adornos(i), GRIS)
    t.add(new Mesh(m.solido, solido))
    // drawn before the headlamps' pool, so the pool still shows on the darkened road
    if (m.sombra) t.add(new Mesh(m.sombra, sombra))
    grupo.add(t)
    return t
  })
  /** `camino` metres of road have gone by. */
  function mover(camino: number) {
    tramos.forEach((t, i) => {
      const d = inicioTramo(i, camino)
      t.position.z = -d
      t.visible = d < 240
    })
  }
  /** Draws every tramo once, seen or not: none then goes to the GPU in the middle of a run. */
  function subir(dibujar: () => void) {
    for (const t of tramos) {
      t.visible = true
      for (const m of t.children) m.frustumCulled = false
    }
    dibujar()
    for (const t of tramos) for (const m of t.children) m.frustumCulled = true
    mover(0)
  }
  mover(0)
  return { grupo, mover, subir }
}
