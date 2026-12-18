import {
  CanvasTexture, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshBasicMaterial,
  Object3D, PlaneGeometry, SRGBColorSpace, Vector2,
} from 'three'

export const RADIO_NEUMATICO = 0.4
export const RUEDAS_TRASERAS = [
  { nombre: 'rueda0', posicion: [2.5716409683, 0.3996939957, 0.8903437257] as const },
  { nombre: 'rueda1', posicion: [0.8690003157, 0.3996940255, 0.8870549798] as const },
]

/** Add the streamed cut's missing rear tires and a canvas contact shadow in truck-local glTF coordinates. */
export function agregarSuelo(camion: Object3D) {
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

  const goma = new MeshBasicMaterial({ color: 0x11100e, toneMapped: false })
  const rin = new MeshBasicMaterial({ color: 0x77736d, toneMapped: false })
  const perfil = [
    [0.15, -0.13], [0.25, -0.13], [0.34, -0.12], [0.39, -0.09], [RADIO_NEUMATICO, -0.04],
    [RADIO_NEUMATICO, 0.04], [0.39, 0.09], [0.34, 0.12], [0.25, 0.13], [0.15, 0.13],
  ].map(([r, x]) => new Vector2(r, x))
  const neumatico = new LatheGeometry(perfil, 32)
  neumatico.rotateZ(Math.PI / 2)
  const disco = new CylinderGeometry(0.145, 0.145, 0.19, 16)
  disco.rotateZ(Math.PI / 2)
  const centro = new CylinderGeometry(0.046, 0.046, 0.20, 12)
  centro.rotateZ(Math.PI / 2)

  for (const rueda of RUEDAS_TRASERAS) {
    const posicion = new Group()
    posicion.name = `neumatico_${rueda.nombre}`
    posicion.position.set(...rueda.posicion)
    const llanta = new Mesh(neumatico, goma)
    llanta.name = 'neumatico'
    llanta.userData.solo = true
    const rinExterior = new Mesh(disco, rin)
    rinExterior.name = 'rin'
    rinExterior.userData.solo = true
    const cubo = new Mesh(centro, rin)
    cubo.name = 'cubo'
    cubo.userData.solo = true
    posicion.add(llanta, rinExterior, cubo)
    suelo.add(posicion)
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
