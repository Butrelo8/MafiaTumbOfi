import {
  AdditiveBlending, CanvasTexture, DoubleSide, Group, LinearSRGBColorSpace, Mesh, MeshBasicMaterial,
  Object3D, PlaneGeometry, SRGBColorSpace,
} from 'three'
import { agxInverso, type RGB } from './vivoCielo'

export const RADIO_NEUMATICO = 0.4
export const RUEDAS_TRASERAS = [
  { nombre: 'rueda0', posicion: [2.5716409683, 0.3996939957, 0.8903437257] as const },
  { nombre: 'rueda1', posicion: [0.8690003157, 0.3996940255, 0.8870549798] as const },
]
/** Truck-local x, z of the four tyres' contact and of the two tail lamps (the lamps sit 0.75 m up at z 1.62). */
export const NEUMATICOS: [number, number][] = [...RUEDAS_TRASERAS.map((r) => [r.posicion[0], r.posicion[2]] as [number, number]), [2.56, -2], [0.89, -2]]
export const CALAVERAS: [number, number][] = [[1.07, 1.62], [2.37, 1.62]]

/** The road under the truck, in truck-local glTF coordinates, added with the streamed cut: a faint lift of the asphalt around it
 * (desktop only, where the road there is pure black), the contact shadow, darkest at the tyres, and a short red falloff under
 * each tail lamp. A phone also keeps its faint pool behind the rear bumper: at its rear stop the space under the truck read as a
 * black hole (review V7). The glows are additive and given as the colour they add on screen; `poner(true)` while the frame goes
 * through the bloom's linear target.
 *
 * The page hangs the group from the scene, not from the truck: the truck's root sits at the origin, so the coordinates hold, and
 * its sway would push the quads under the asphalt, which cuts them along a straight line. */
export function agregarSuelo(camion: Object3D, telefono = false) {
  const suelo = new Group()
  suelo.name = 'suelo_exterior'
  const luces: { material: MeshBasicMaterial; color: RGB; lineal: RGB }[] = []

  const capa = (nombre: string, ancho: number, largo: number, x: number, y: number, z: number, orden: number, material: MeshBasicMaterial) => {
    const m = new Mesh(new PlaneGeometry(ancho, largo), material)
    m.name = nombre
    m.position.set(x, y, z)
    m.rotation.x = -Math.PI / 2
    m.renderOrder = orden
    m.userData.solo = true
    suelo.add(m)
    return material
  }
  const luz = (nombre: string, ancho: number, largo: number, x: number, y: number, z: number, map: CanvasTexture, color: RGB, orden = 1) => {
    const material = capa(nombre, ancho, largo, x, y, z, orden, new MeshBasicMaterial({
      map, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, fog: false,
    }))
    luces.push({ material, color, lineal: agxInverso(color) })
  }

  if (!telefono) luz('asfalto', 9, 13, 1.72, 0.003, -0.5, manchas(128, 192, [[64, 96, 64, 96, 1]], 0.25), [17, 16, 17])
  else luz('luz_trasera', 4.6, 5.2, 1.72, 0.004, 2.6, manchas(128, 128, [[64, 64, 64, 64, 1]], 0), [32, 23, 17])

  // the shadow's canvas: 256 x 512 over 2.65 x 6.1 m, its top row toward the front of the truck
  const ANCHO = 2.65, LARGO = 6.1, ZC = -0.474
  const u = (x: number) => ((x - 1.72) / ANCHO + 0.5) * 256, v = (z: number) => ((z - ZC) / LARGO + 0.5) * 512
  const mpx = 256 / ANCHO, mpz = 512 / LARGO
  capa('sombra_contacto', ANCHO, LARGO, 1.72, 0.006, ZC, 2, new MeshBasicMaterial({
    map: manchas(256, 512, [
      [128, 256, 128, 256, 0.45], // the whole footprint
      [128, v(-0.55), 1.0 * mpx, 2.3 * mpz, 0.5], // under the chassis
      ...NEUMATICOS.map(([x, z]) => [u(x), v(z), 0.36 * mpx, 0.62 * mpz, 0.85] as Mancha),
    ], 0.3, '9, 7, 5'), transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true, toneMapped: false,
  }))

  for (const [x, z] of CALAVERAS) luz('luz_calavera', 0.8, 1.1, x, 0.008, z - 0.15, manchas(64, 96, [[32, 40, 32, 56, 1]], 0), [30, 3, 2], 3) // after the shadow; starts under the bumper so no dark gap shows on screen

  camion.add(suelo)
  let lineal: boolean | undefined
  const poner = (conBloom: boolean) => {
    if (conBloom === lineal) return
    lineal = conBloom
    for (const l of luces) l.material.color.setRGB(...(conBloom ? l.lineal : l.color.map((c) => c / 255) as RGB), conBloom ? LinearSRGBColorSpace : SRGBColorSpace)
  }
  poner(false)
  return { grupo: suelo, poner }
}

/** Centre, radii and peak alpha, in canvas pixels. */
type Mancha = [number, number, number, number, number]

/** Soft elliptic patches in one canvas, `rgb` with a smooth fall of alpha from each centre; `plano` is the share of the radius
 * that stays at the peak. */
function manchas(ancho: number, alto: number, lista: Mancha[], plano: number, rgb = '255, 255, 255') {
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')!
  for (const [x, y, rx, ry, a] of lista) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, s = Math.min(1, Math.max(0, (t - plano) / (1 - plano)))
      g.addColorStop(t, `rgba(${rgb}, ${a * (1 - s * s * (3 - 2 * s))})`)
    }
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  // WebKit reads the faint texels of a white gradient back as colours (speckles on the road): alpha alone carries the shape.
  // The shadow is not additive, and a premultiplied canvas could not hold its near black exactly
  if (rgb === '255, 255, 255') {
    const pixeles = ctx.getImageData(0, 0, ancho, alto)
    for (let i = 0; i < pixeles.data.length; i += 4) pixeles.data.fill(255, i, i + 3)
    ctx.putImageData(pixeles, 0, 0)
  }
  const textura = new CanvasTexture(canvas)
  textura.colorSpace = SRGBColorSpace
  return textura
}
