import { Box3, BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, DoubleSide, LinearFilter, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, Raycaster, SRGBColorSpace, TextureLoader, Vector2, Vector3, type Camera, type InstancedMesh, type Scene, type WebGLRenderer } from 'three'
import catalog from '../data/catalog.json'
import { esAngosto, fovVertical, parada } from './vivoRuta'

const lanzamiento = catalog.releases[0]

/** Keeps the usable named glass patch available after the cabin bake splits and merges its meshes. */
export function preservarPantallaRelease(raiz: Object3D) {
  const pantallas: Mesh[] = []
  raiz.traverse((o) => { if ((o as Mesh).isMesh && o.name === 'g63_pantalla') pantallas.push(o as Mesh) })
  const pantalla = pantallas.sort((a, b) => (b.geometry.index?.count ?? b.geometry.attributes.position.count) - (a.geometry.index?.count ?? a.geometry.attributes.position.count))[0]
  if (!pantalla) return undefined
  pantalla.userData.solo = true
  return pantalla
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

/** What a ray from `camara` to the glass can meet, as a flat list: of each mesh only the triangles inside the box that holds both
 * ends, posed as they are now. Raycasting the whole scene for every sample froze the page for 7 s on a desktop. */
function estorbos(escena: Object3D, pantalla: Mesh, camara: Camera) {
  const caja = new Box3().setFromObject(pantalla).expandByPoint(camara.getWorldPosition(new Vector3()))
  const lista: Object3D[] = [], v = new Vector3(), tri = new Box3(), limites = new Box3()
  escena.traverse((o) => {
    const m = o as Mesh & { isSkinnedMesh?: boolean }
    // the glass itself, and whatever is not a plain mesh, is tested as it is
    if (o === pantalla || !m.isMesh || (o as InstancedMesh).isInstancedMesh || Array.isArray(m.material)) { if ((o as { geometry?: unknown }).geometry) lista.push(o); return }
    const src = m.geometry, base = src.getAttribute('position'), posada = m.isSkinnedMesh || !!src.morphAttributes.position
    if (!posada) {
      if (!src.boundingBox) src.computeBoundingBox()
      if (!limites.copy(src.boundingBox!).applyMatrix4(m.matrixWorld).intersectsBox(caja)) return
    }
    const local = new Float32Array(base.count * 3), mundo = new Float32Array(base.count * 3)
    for (let i = 0; i < base.count; i++) {
      m.getVertexPosition(i, v).toArray(local, i * 3)
      v.applyMatrix4(m.matrixWorld).toArray(mundo, i * 3)
    }
    const n = src.index ? src.index.count : base.count, dentro: number[] = []
    for (let t = 0; t + 2 < n; t += 3) {
      const a = src.index ? src.index.getX(t) : t, b = src.index ? src.index.getX(t + 1) : t + 1, c = src.index ? src.index.getX(t + 2) : t + 2
      tri.makeEmpty().expandByPoint(v.fromArray(mundo, a * 3)).expandByPoint(v.fromArray(mundo, b * 3)).expandByPoint(v.fromArray(mundo, c * 3))
      if (tri.intersectsBox(caja)) dentro.push(a, b, c)
    }
    if (!dentro.length) return
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(local, 3))
    g.setIndex(dentro)
    const copia = new Mesh(g, m.material)
    copia.matrixWorld.copy(m.matrixWorld)
    lista.push(copia)
  })
  return lista
}

/** Fits a 2:1 release card inside the projected glass and conforms it to the actual screen mesh. */
export function geometriaPantalla(pantalla: Mesh, camara: Camera, escena?: Scene) {
  const posiciones = pantalla.geometry.getAttribute('position') as BufferAttribute
  pantalla.updateWorldMatrix(true, false)
  camara.updateWorldMatrix(true, false)
  const proyectados = Array.from({ length: posiciones.count }, (_, i) => {
    const punto = pantalla.localToWorld(new Vector3().fromBufferAttribute(posiciones, i))
    punto.project(camara)
    return new Vector2(punto.x * camara.aspect, punto.y)
  })
  const hull = envolventeConvexa(proyectados)
  const minX = Math.min(...hull.map((p) => p.x)), maxX = Math.max(...hull.map((p) => p.x))
  const minY = Math.min(...hull.map((p) => p.y)), maxY = Math.max(...hull.map((p) => p.y))
  const alto = Math.min(maxY - minY, (maxX - minX) / 2)
  const raycaster = new Raycaster()
  const aspecto = camara.aspect || 1
  const tocaPantalla = (p: Vector2) => {
    raycaster.setFromCamera(new Vector2(p.x / aspecto, p.y), camara)
    return raycaster.intersectObject(pantalla, false).length > 0
  }
  const delante = escena && estorbos(escena, pantalla, camara)
  const visible = (p: Vector2) => {
    if (!delante) return tocaPantalla(p)
    raycaster.setFromCamera(new Vector2(p.x / aspecto, p.y), camara)
    return raycaster.intersectObjects(delante, false)[0]?.object === pantalla
  }
  const punto = (centro: Vector2, escala: number, x: number, y: number) =>
    new Vector2(centro.x + alto * escala * (x * 2 - 1), centro.y + alto * escala * (y - 0.5))
  const cabe = (centro: Vector2, escala: number, columnas: number, filas: number, comprobarVisibilidad = false) => {
    for (let y = 0; y <= filas; y++) for (let x = 0; x <= columnas; x++) {
      const p = punto(centro, escala, x / columnas, y / filas)
      if (!dentro(p, hull) || !(comprobarVisibilidad ? visible(p) : tocaPantalla(p))) return false
    }
    return true
  }
  const opciones: { centro: Vector2; escala: number }[] = []
  for (let y = 0; y < 7; y++) for (let x = 0; x < 11; x++) {
    const centro = new Vector2(minX + (maxX - minX) * (x + 0.5) / 11, minY + (maxY - minY) * (y + 0.5) / 7)
    if (!dentro(centro, hull) || !tocaPantalla(centro)) continue
    let dentroSuperficie = 0, fueraSuperficie = 1
    for (let i = 0; i < 16; i++) {
      const medio = (dentroSuperficie + fueraSuperficie) / 2
      if (cabe(centro, medio, 2, 2)) dentroSuperficie = medio
      else fueraSuperficie = medio
    }
    opciones.push({ centro, escala: dentroSuperficie })
  }
  opciones.sort((a, b) => b.escala - a.escala || b.centro.x - a.centro.x)
  let centroPantalla: Vector2 | undefined, escala = 0
  for (const opcion of opciones) {
    if (opcion.escala <= escala) break
    let dentroVisible = 0, fueraVisible = opcion.escala
    if (cabe(opcion.centro, opcion.escala * 0.75, 2, 2, true)) dentroVisible = opcion.escala * 0.75
    else if (cabe(opcion.centro, opcion.escala * 0.35, 2, 2, true)) dentroVisible = opcion.escala * 0.35
    else continue
    for (let i = 0; i < 10; i++) {
      const medio = (dentroVisible + fueraVisible) / 2
      if (cabe(opcion.centro, medio, 2, 2, true)) dentroVisible = medio
      else fueraVisible = medio
    }
    if (dentroVisible > escala) { centroPantalla = opcion.centro; escala = dentroVisible }
  }
  if (!centroPantalla) throw new Error('No se pudo proyectar la portada sobre g63_pantalla')
  const camaraMundo = camara.getWorldPosition(new Vector3())
  const columnas = 8, filas = 4, puntos: number[] = [], uvs: number[] = [], indices: number[] = []
  escala *= 0.9
  while (escala > 0.05 && !cabe(centroPantalla, escala, columnas, filas, true)) escala *= 0.9
  if (escala <= 0.05) throw new Error('No se pudo proyectar la portada sobre g63_pantalla')
  const izquierda = centroPantalla.x - alto * escala, derecha = centroPantalla.x + alto * escala
  const abajo = centroPantalla.y - alto * escala / 2, arriba = centroPantalla.y + alto * escala / 2
  for (let y = 0; y <= filas; y++) for (let x = 0; x <= columnas; x++) {
    raycaster.setFromCamera(new Vector2((izquierda + (derecha - izquierda) * x / columnas) / aspecto, abajo + (arriba - abajo) * y / filas), camara)
    const golpe = raycaster.intersectObject(pantalla, false)[0]
    if (!golpe) throw new Error('No se pudo proyectar la portada sobre g63_pantalla')
    const puntoMundo = golpe.point.clone().addScaledVector(camaraMundo.clone().sub(golpe.point).normalize(), 0.002)
    const punto = pantalla.worldToLocal(puntoMundo)
    puntos.push(...punto.toArray())
    uvs.push(x / columnas, y / filas)
  }
  for (let y = 0; y < filas; y++) for (let x = 0; x < columnas; x++) {
    const a = y * (columnas + 1) + x, b = a + 1, d = a + columnas + 1, c = d + 1
    indices.push(a, b, c, a, c, d)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(puntos), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

/** The card is drawn with the page's own font, so its words are as wide on every device as in the still under the canvas: a system
 * font's differ, and the title doubled while the still faded. */
const LETRA = 'Archivo, system-ui, sans-serif'

/** Waits for the card's two weights, a few seconds at most: without them the canvas would draw with the fallback. */
function letraLista(texto: string) {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve()
  return Promise.race([
    Promise.all(['400', '600'].map((peso) => document.fonts.load(`${peso} 34px Archivo`, texto))).catch(() => undefined),
    new Promise((r) => setTimeout(r, 3000)),
  ])
}

function portada(imagen: CanvasImageSource, titulo: string, subtitulo: string, telefono: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#111820'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(imagen, 10, 10, 236, 236)
  ctx.fillStyle = '#f5f1e9'
  ctx.font = `600 34px ${LETRA}`
  ctx.textBaseline = 'middle'
  ctx.fillText(titulo, 266, telefono ? 128 : 105, 232)
  if (telefono) return new CanvasTexture(canvas)
  ctx.fillStyle = '#d1c8b8'
  ctx.font = `400 19px ${LETRA}`
  ctx.fillText(subtitulo, 266, 151, 232)
  ctx.fillStyle = '#ffbd70'
  ctx.fillRect(266, 181, 210, 3)
  ctx.fillStyle = '#d1c8b8'
  ctx.font = `600 15px ${LETRA}`
  ctx.fillText('MAFIA TUMBADA', 266, 211, 232)
  return new CanvasTexture(canvas)
}

/** Pins the current catalog cover to the preserved console patch. The patch is placed at once, unseen, and handed to `alColocar`
 * (the opening framing comes from it); the picture follows, so a slow or missing file cannot leave the camera in the wrong place. */
export async function cargarPantallaRelease(pantalla: Mesh | undefined, camara: PerspectiveCamera, renderer: WebGLRenderer, escena: Scene, telefono: boolean, enReposo = <T>(medir: () => T) => medir(), alColocar: (superficie: Mesh) => void = () => {}, compilar?: (o: Mesh) => Promise<unknown>) {
  if (!pantalla) return undefined
  const aspecto = camara.aspect || 1
  const apertura = parada(0, esAngosto())
  const interior = new PerspectiveCamera(fovVertical(apertura.lens, aspecto), aspecto, camara.near, camara.far)
  const convertir = ([x, y, z]: [number, number, number]) => new Vector3(x, z, -y)
  interior.position.copy(convertir(apertura.pos))
  interior.lookAt(convertir(apertura.mira))
  interior.updateMatrixWorld(true)
  const material = new MeshBasicMaterial({ side: DoubleSide, toneMapped: false, depthWrite: false, visible: false })
  const superficie = new Mesh(enReposo(() => geometriaPantalla(pantalla, interior, escena)), material)
  superficie.userData.solo = true
  superficie.renderOrder = 2
  pantalla.add(superficie)
  alColocar(superficie)
  const [cubierta] = await Promise.all([new TextureLoader().loadAsync(lanzamiento.cover), letraLista(lanzamiento.title + lanzamiento.subtitle + 'MAFIA TUMBADA')])
  const textura = portada(cubierta.image as CanvasImageSource, lanzamiento.title, lanzamiento.subtitle, telefono)
  cubierta.dispose()
  textura.colorSpace = SRGBColorSpace
  textura.wrapS = ClampToEdgeWrapping
  textura.wrapT = ClampToEdgeWrapping
  textura.minFilter = LinearFilter
  material.map = textura
  material.needsUpdate = true
  await (compilar?.(superficie) ?? renderer.compileAsync(superficie, interior, escena)) // built before it is drawn: the frames go on meanwhile
  material.visible = true
  superficie.name = 'pantalla-release' // named once the picture is on it: what the checks and the still capture wait for
  return superficie
}
