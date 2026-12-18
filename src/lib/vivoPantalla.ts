import { BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, DoubleSide, LinearFilter, Mesh, MeshBasicMaterial, Object3D, SRGBColorSpace, TextureLoader, Vector3, type Camera, type Scene, type WebGLRenderer } from 'three'
import catalog from '../data/catalog.json'

const lanzamiento = catalog.releases[0]

/** Local-space quad inset on the camera-facing side of the console's existing screen mesh. */
export function geometriaPantalla(pantalla: Mesh, camara: Camera) {
  const base = pantalla.geometry
  if (!base.boundingBox) base.computeBoundingBox()
  const caja = base.boundingBox!
  const centro = caja.getCenter(new Vector3())
  const tam = caja.getSize(new Vector3())
  const ejes = [tam.x, tam.y, tam.z]
  const normal = ejes.indexOf(Math.min(...ejes))
  const cara = [0, 1, 2].filter((eje) => eje !== normal)
  pantalla.updateWorldMatrix(true, false)
  camara.updateWorldMatrix(true, false)
  const localCamara = pantalla.worldToLocal(camara.getWorldPosition(new Vector3()))
  const lado = localCamara.getComponent(normal) >= centro.getComponent(normal) ? 1 : -1
  const plano = centro.toArray()
  plano[normal] = (lado > 0 ? caja.max : caja.min).getComponent(normal) + lado * 0.002
  const ancho = ejes[cara[0]] * 0.43, alto = ejes[cara[1]] * 0.43
  const p = (u: number, v: number) => {
    const q = [...plano]
    q[cara[0]] += u * ancho
    q[cara[1]] += v * alto
    return q
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array([...p(-1, -1), ...p(1, -1), ...p(1, 1), ...p(-1, 1)]), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2))
  g.setIndex([0, 1, 2, 0, 2, 3])
  g.computeVertexNormals()
  return g
}

function portada(imagen: CanvasImageSource, titulo: string, subtitulo: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#111820'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(imagen, 10, 10, 236, 236)
  ctx.fillStyle = '#f5f1e9'
  ctx.font = '700 30px system-ui, sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText(titulo, 266, 105, 232)
  ctx.fillStyle = '#d1c8b8'
  ctx.font = '500 19px system-ui, sans-serif'
  ctx.fillText(subtitulo, 266, 151, 232)
  ctx.fillStyle = '#ffbd70'
  ctx.fillRect(266, 181, 210, 3)
  ctx.fillStyle = '#d1c8b8'
  ctx.font = '600 15px system-ui, sans-serif'
  ctx.fillText('MAFIA TUMBADA', 266, 211, 232)
  return new CanvasTexture(canvas)
}

/** Loads the current catalog cover after first paint and pins it to the console display. */
export async function cargarPantallaRelease(raiz: Object3D, camara: Camera, renderer: WebGLRenderer, escena: Scene) {
  const pantalla = raiz.getObjectByName('g63_pantalla') as Mesh | undefined
  if (!pantalla?.isMesh) return
  const cubierta = await new TextureLoader().loadAsync(lanzamiento.cover)
  const textura = portada(cubierta.image as CanvasImageSource, lanzamiento.title, lanzamiento.subtitle)
  cubierta.dispose()
  textura.colorSpace = SRGBColorSpace
  textura.wrapS = ClampToEdgeWrapping
  textura.wrapT = ClampToEdgeWrapping
  textura.minFilter = LinearFilter
  const material = new MeshBasicMaterial({ map: textura, side: DoubleSide, toneMapped: false, depthWrite: false })
  const superficie = new Mesh(geometriaPantalla(pantalla, camara), material)
  superficie.name = 'pantalla-release'
  superficie.userData.solo = true
  superficie.renderOrder = 2
  await renderer.compileAsync(superficie, camara, escena)
  pantalla.add(superficie)
}
