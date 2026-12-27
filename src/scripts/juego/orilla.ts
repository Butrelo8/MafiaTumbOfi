// The land beside the game's road: the slice's tramos, built once from lib/juegoOrilla's places, moved and hidden as the road
// goes by, and the painted boards' picture.
import { CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, SRGBColorSpace } from 'three'
import { adornos, inicioTramo, TRAMOS } from '../../lib/juegoOrilla'
import { mallasTramo } from '../../lib/juegoMallas'

/** Set when the script is bundled (pages/juego/juego.js.ts): the flat grey view. */
declare const GRIS: boolean

/** The boards' one picture: the kilometre post on the left, the green destination board beside it. */
function tableros() {
  const c = Object.assign(document.createElement('canvas'), { width: 640, height: 200 })
  const g = c.getContext('2d')!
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
  const solido = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false, fog: !GRIS })
  const letrero = new MeshBasicMaterial({ map: tableros(), vertexColors: true, side: DoubleSide, toneMapped: false })
  const sombra = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, forceSinglePass: true })
  const tramos = Array.from({ length: TRAMOS }, (_, i) => {
    const t = new Group()
    const m = mallasTramo(i, adornos(i), GRIS)
    t.add(new Mesh(m.solido, solido))
    if (m.letrero) t.add(new Mesh(m.letrero, letrero))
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
