// The land beside the game's road: the slice's tramos, built once from lib/juegoOrilla's places, moved and hidden as the road
// goes by, and the painted boards' picture.
import { CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, SRGBColorSpace } from 'three'
import { adornos, inicioTramo, TRAMOS } from '../../lib/juegoOrilla'
import { mallasTramo } from '../../lib/juegoMallas'

/** Set when the script is bundled (pages/juego/juego.js.ts): the flat grey view. */
declare const GRIS: boolean

/** The boards' one picture: the kilometre post on the left, the Veracruz sign beside it. */
function tableros() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 192 })
  const g = c.getContext('2d')!
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#1c6b47'; g.fillRect(0, 0, 512, 192)
  g.strokeStyle = '#e8efe6'; g.lineWidth = 5
  g.strokeRect(6, 6, 84, 180)
  g.strokeRect(118, 6, 372, 96)
  g.fillStyle = '#e8efe6'; g.font = '700 30px system-ui, sans-serif'
  g.fillText('km', 48, 36)
  g.font = '800 52px system-ui, sans-serif'
  ;['2', '4', '0'].forEach((d, i) => g.fillText(d, 48, 78 + i * 42))
  g.fillText('VERACRUZ', 274, 56, 270)
  g.beginPath()
  for (const [i, [x, y]] of [[420, 46], [446, 46], [446, 30], [474, 54], [446, 78], [446, 62], [420, 62]].entries()) g[i ? 'lineTo' : 'moveTo'](x, y)
  g.fill()
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, anisotropy: 8 })
}

export function crearOrilla() {
  const grupo = new Group()
  const solido = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false, fog: !GRIS })
  const letrero = new MeshBasicMaterial({ map: tableros(), vertexColors: true, side: DoubleSide, toneMapped: false })
  const tramos = Array.from({ length: TRAMOS }, (_, i) => {
    const t = new Group()
    const m = mallasTramo(i, adornos(i), GRIS)
    t.add(new Mesh(m.solido, solido))
    if (m.letrero) t.add(new Mesh(m.letrero, letrero))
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
