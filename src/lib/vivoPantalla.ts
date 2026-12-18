import { BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, DoubleSide, LinearFilter, Mesh, MeshBasicMaterial, Object3D, Plane, Raycaster, SRGBColorSpace, TextureLoader, Vector2, Vector3, type Camera, type Scene, type WebGLRenderer } from 'three'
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

function envolventeConvexa(puntos: Vector2[]) {
  const ordenados = [...puntos].sort((a, b) => a.x - b.x || a.y - b.y)
  const cruz = (o: Vector2, a: Vector2, b: Vector2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const mitad = (p: Vector2[]) => {
    const hull: Vector2[] = []
    for (const punto of p) {
      while (hull.length > 1 && cruz(hull[hull.length - 2], hull[hull.length - 1], punto) <= 0) hull.pop()
      hull.push(punto)
    }
    return hull
  }
  const abajo = mitad(ordenados)
  const arriba = mitad(ordenados.reverse())
  abajo.pop(); arriba.pop()
  return [...abajo, ...arriba]
}

function dentro(punto: Vector2, poligono: Vector2[]) {
  return poligono.every((a, i) => {
    const b = poligono[(i + 1) % poligono.length]
    return (b.x - a.x) * (punto.y - a.y) - (b.y - a.y) * (punto.x - a.x) >= -1e-7
  })
}

/** Fits the 2:1 release card inside the glass silhouette projected by this stop's camera. */
export function geometriaPantalla(pantalla: Mesh, camara: Camera) {
  const posiciones = pantalla.geometry.getAttribute('position') as BufferAttribute
  const { centro, axes } = ejesPantalla(posiciones)
  const normal = axes[0].clone()

  pantalla.updateWorldMatrix(true, false)
  camara.updateWorldMatrix(true, false)
  const localCamara = pantalla.worldToLocal(camara.getWorldPosition(new Vector3()))
  if (localCamara.sub(centro).dot(normal) < 0) normal.negate()

  const profundidades = Array.from({ length: posiciones.count }, (_, i) =>
    new Vector3().fromBufferAttribute(posiciones, i).sub(centro).dot(normal))
  const frente = Math.max(...profundidades)
  const centroFrente = centro.clone().addScaledVector(normal, frente)
  const hull = envolventeConvexa(profundidades.flatMap((d, i) => {
    if (d < frente - 0.001) return []
    const punto = pantalla.localToWorld(new Vector3().fromBufferAttribute(posiciones, i))
    punto.project(camara)
    return [new Vector2(punto.x * camara.aspect, punto.y)]
  }))
  const minX = Math.min(...hull.map((p) => p.x)), maxX = Math.max(...hull.map((p) => p.x))
  const minY = Math.min(...hull.map((p) => p.y)), maxY = Math.max(...hull.map((p) => p.y))
  const centroPantalla = hull.reduce((p, q) => p.add(q), new Vector2()).multiplyScalar(1 / hull.length)
  const alto = Math.min(maxY - minY, (maxX - minX) / 2)
  const esquinas = (escala: number) => [
    new Vector2(centroPantalla.x - alto * escala, centroPantalla.y - alto * escala / 2),
    new Vector2(centroPantalla.x + alto * escala, centroPantalla.y - alto * escala / 2),
    new Vector2(centroPantalla.x + alto * escala, centroPantalla.y + alto * escala / 2),
    new Vector2(centroPantalla.x - alto * escala, centroPantalla.y + alto * escala / 2),
  ]
  let dentroHull = 0, fueraHull = 1
  for (let i = 0; i < 32; i++) {
    const medio = (dentroHull + fueraHull) / 2
    if (esquinas(medio).every((p) => dentro(p, hull))) dentroHull = medio
    else fueraHull = medio
  }

  const centroPlano = pantalla.localToWorld(centroFrente.addScaledVector(normal, 0.002))
  const horizontal = axes[1].clone().transformDirection(pantalla.matrixWorld)
  const vertical = axes[2].clone().transformDirection(pantalla.matrixWorld)
  const normalMundo = horizontal.cross(vertical).normalize()
  const desdeCamara = camara.getWorldPosition(new Vector3()).sub(centroPlano)
  if (normalMundo.dot(desdeCamara) < 0) normalMundo.negate()
  const plano = new Plane().setFromNormalAndCoplanarPoint(normalMundo, centroPlano)
  const raycaster = new Raycaster()
  const aspecto = camara.aspect || 1
  const puntos = esquinas(dentroHull * 0.9).map((p) => {
    raycaster.setFromCamera(new Vector2(p.x / aspecto, p.y), camara)
    const interseccion = raycaster.ray.intersectPlane(plano, new Vector3())
    if (!interseccion) throw new Error('No se pudo proyectar la portada sobre g63_pantalla')
    return pantalla.worldToLocal(interseccion)
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array([
    ...puntos[0].toArray(), ...puntos[1].toArray(), ...puntos[2].toArray(), ...puntos[3].toArray(),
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
