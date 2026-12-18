import { BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, DoubleSide, LinearFilter, Mesh, MeshBasicMaterial, Object3D, SRGBColorSpace, TextureLoader, Vector3, type Camera, type Scene, type WebGLRenderer } from 'three'
import catalog from '../data/catalog.json'

const lanzamiento = catalog.releases[0]

/** Principal local axes for a shallow screen mesh, including screens tilted off the world axes. */
function ejesPantalla(posiciones: BufferAttribute) {
  const centro = new Vector3()
  for (let i = 0; i < posiciones.count; i++) centro.add(new Vector3().fromBufferAttribute(posiciones, i))
  centro.multiplyScalar(1 / posiciones.count)

  const cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let i = 0; i < posiciones.count; i++) {
    const d = new Vector3().fromBufferAttribute(posiciones, i).sub(centro)
    const q = [d.x, d.y, d.z]
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) cov[a][b] += q[a] * q[b]
  }

  const vectors = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  for (let step = 0; step < 16; step++) {
    let p = 0, q = 1
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) if (Math.abs(cov[a][b]) > Math.abs(cov[p][q])) [p, q] = [a, b]
    if (Math.abs(cov[p][q]) < 1e-12) break
    const angle = 0.5 * Math.atan2(2 * cov[p][q], cov[q][q] - cov[p][p])
    const c = Math.cos(angle), s = Math.sin(angle)
    const app = cov[p][p], aqq = cov[q][q], apq = cov[p][q]
    for (let k = 0; k < 3; k++) if (k !== p && k !== q) {
      const akp = cov[k][p], akq = cov[k][q]
      cov[k][p] = cov[p][k] = c * akp - s * akq
      cov[k][q] = cov[q][k] = s * akp + c * akq
    }
    cov[p][p] = c * c * app - 2 * s * c * apq + s * s * aqq
    cov[q][q] = s * s * app + 2 * s * c * apq + c * c * aqq
    cov[p][q] = cov[q][p] = 0
    for (let k = 0; k < 3; k++) {
      const vkp = vectors[k][p], vkq = vectors[k][q]
      vectors[k][p] = c * vkp - s * vkq
      vectors[k][q] = s * vkp + c * vkq
    }
  }

  const order = [0, 1, 2].sort((a, b) => cov[a][a] - cov[b][b])
  const axes = order.map((i) => new Vector3(vectors[0][i], vectors[1][i], vectors[2][i]).normalize())
  return { centro, axes }
}

/** Local-space quad fitted to the camera-facing plane of the existing screen mesh. */
export function geometriaPantalla(pantalla: Mesh, camara: Camera) {
  const posiciones = pantalla.geometry.getAttribute('position') as BufferAttribute
  const { centro, axes } = ejesPantalla(posiciones)
  const horizontal = axes[1].clone().setLength(1)
  const vertical = axes[2].clone().setLength(1)
  if (Math.abs(vertical.x) > Math.abs(horizontal.x)) {
    const temporal = horizontal.clone()
    horizontal.copy(vertical)
    vertical.copy(temporal)
  }
  if (horizontal.x < 0) horizontal.negate()
  if (vertical.y < 0) vertical.negate()
  const normal = horizontal.clone().cross(vertical).normalize()

  pantalla.updateWorldMatrix(true, false)
  camara.updateWorldMatrix(true, false)
  const localCamara = pantalla.worldToLocal(camara.getWorldPosition(new Vector3()))
  if (localCamara.sub(centro).dot(normal) < 0) normal.negate()

  const rangos = [horizontal, vertical, normal].map((axis) => {
    let min = Infinity, max = -Infinity
    for (let i = 0; i < posiciones.count; i++) {
      const distancia = new Vector3().fromBufferAttribute(posiciones, i).sub(centro).dot(axis)
      min = Math.min(min, distancia)
      max = Math.max(max, distancia)
    }
    return { min, max }
  })
  const centroPlano = centro.clone()
    .addScaledVector(horizontal, (rangos[0].min + rangos[0].max) / 2)
    .addScaledVector(vertical, (rangos[1].min + rangos[1].max) / 2)
    .addScaledVector(normal, rangos[2].max + 0.002)
  const ancho = (rangos[0].max - rangos[0].min) * 0.43
  const alto = (rangos[1].max - rangos[1].min) * 0.43
  const p = (u: number, v: number) => centroPlano.clone()
    .addScaledVector(horizontal, u * ancho)
    .addScaledVector(vertical, v * alto)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array([
    ...p(-1, -1).toArray(), ...p(1, -1).toArray(), ...p(1, 1).toArray(), ...p(-1, 1).toArray(),
  ]), 3))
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
