// The land beside the game's road: eight tramos built once from lib/juegoOrilla's places, moved and hidden as the road goes by.
import {
  AdditiveBlending, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, type Quaternion, type Texture,
} from 'three'
import { adornos, inicioTramo, TRAMOS, type Variante } from '../../lib/juegoOrilla'
import { ATLAS, mallasTramo, ROTULOS } from '../../lib/juegoMallas'

/** Background and lettering of each sign, in `ROTULOS`' order. */
const PINTURA = [['#d9c64a', '#1c1608'], ['#a8362b', '#f4e9d4'], ['#e8e0cc', '#8a2320'], ['#1f7a78', '#f2f0e4'], ['#2c4f8a', '#f0e6c8'], ['#d27a2c', '#20130a']]

function rotulos() {
  const c = Object.assign(document.createElement('canvas'), { width: ATLAS.ancho, height: ATLAS.alto })
  const g = c.getContext('2d')!
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  ROTULOS.forEach((texto, i) => {
    const [fondo, letra] = PINTURA[i], y = i * 96
    g.fillStyle = fondo; g.fillRect(0, y, ATLAS.ancho, 96)
    g.strokeStyle = letra; g.lineWidth = 4; g.strokeRect(8, y + 8, ATLAS.ancho - 16, 80)
    g.fillStyle = letra; g.font = '800 50px system-ui, sans-serif'
    g.fillText(texto, ATLAS.ancho / 2, y + 50, ATLAS.ancho - 40)
  })
  // the kilometre board
  const y = ROTULOS.length * 96
  g.fillStyle = '#1c6b47'; g.fillRect(0, y, 96, 192)
  g.strokeStyle = '#e8efe6'; g.lineWidth = 5; g.strokeRect(6, y + 6, 84, 180)
  g.fillStyle = '#e8efe6'; g.font = '700 30px system-ui, sans-serif'
  g.fillText('km', 48, y + 36)
  g.font = '800 52px system-ui, sans-serif'
  ;['2', '4', '0'].forEach((d, i) => g.fillText(d, 48, y + 78 + i * 42))
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, anisotropy: 8 })
}

export function crearOrilla(variante: Variante, halo: Texture, frente: Quaternion) {
  const grupo = new Group()
  const solido = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false })
  const luz = new MeshBasicMaterial({ map: halo, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, fog: false, side: DoubleSide })
  const letrero = new MeshBasicMaterial({ map: rotulos(), color: 0xc4c4c4, side: DoubleSide, toneMapped: false })
  const tramos = Array.from({ length: TRAMOS }, (_, i) => {
    const t = new Group()
    const m = mallasTramo(adornos(variante, i), frente, i)
    t.add(new Mesh(m.solido, solido))
    if (m.letrero) t.add(new Mesh(m.letrero, letrero))
    if (m.luz) t.add(Object.assign(new Mesh(m.luz, luz), { renderOrder: 2 }))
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
  mover(0)
  return { grupo, mover }
}
