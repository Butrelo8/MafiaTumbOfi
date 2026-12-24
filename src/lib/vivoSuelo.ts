import {
  AdditiveBlending, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial,
  Object3D, PlaneGeometry, SRGBColorSpace,
} from 'three'

export const RADIO_NEUMATICO = 0.4
export const RUEDAS_TRASERAS = [
  { nombre: 'rueda0', posicion: [2.5716409683, 0.3996939957, 0.8903437257] as const },
  { nombre: 'rueda1', posicion: [0.8690003157, 0.3996940255, 0.8870549798] as const },
]

/** Add a canvas contact shadow under the streamed cut, in truck-local glTF coordinates. `telefono` adds a faint pool of light on the
 * road behind the rear bumper: at the phone's rear stop the space under the truck read as a black hole (review V7). */
export function agregarSuelo(camion: Object3D, telefono = false) {
  const suelo = new Group()
  suelo.name = 'suelo_exterior'

  const sombra = new Mesh(new PlaneGeometry(2.65, 6.1), new MeshBasicMaterial({
    map: texturaSombra(), transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false,
  }))
  sombra.name = 'sombra_contacto'
  sombra.position.set(1.72, 0.006, -0.474)
  sombra.rotation.x = -Math.PI / 2
  sombra.userData.solo = true
  suelo.add(sombra)
  if (telefono) {
    const luz = new Mesh(new PlaneGeometry(4.6, 5.2), new MeshBasicMaterial({
      map: texturaLuz(), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    }))
    luz.name = 'luz_trasera'
    luz.position.set(1.72, 0.01, 2.6)
    luz.rotation.x = -Math.PI / 2
    luz.renderOrder = 1
    luz.userData.solo = true
    suelo.add(luz)
  }

  camion.add(suelo)
  return suelo
}

function texturaSombra() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.save()
  ctx.scale(1, 2)
  const gradiente = ctx.createRadialGradient(128, 128, 4, 128, 128, 128)
  gradiente.addColorStop(0, 'rgba(9, 7, 5, 0.42)')
  gradiente.addColorStop(0.55, 'rgba(9, 7, 5, 0.25)')
  gradiente.addColorStop(1, 'rgba(9, 7, 5, 0)')
  ctx.fillStyle = gradiente
  ctx.fillRect(0, 0, 256, 256)
  ctx.restore()
  const textura = new CanvasTexture(canvas)
  textura.colorSpace = SRGBColorSpace
  return textura
}

function texturaLuz() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const gradiente = ctx.createRadialGradient(128, 128, 8, 128, 128, 128)
  gradiente.addColorStop(0, 'rgb(34, 24, 18)')
  gradiente.addColorStop(0.5, 'rgb(22, 16, 12)')
  gradiente.addColorStop(1, 'rgb(0, 0, 0)')
  ctx.fillStyle = gradiente
  ctx.fillRect(0, 0, 256, 256)
  const textura = new CanvasTexture(canvas)
  textura.colorSpace = SRGBColorSpace
  return textura
}
