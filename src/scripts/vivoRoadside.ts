// A four-road-period verge: its phase wraps independently of the 192 m baked road.
import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Object3D, SRGBColorSpace, TextureLoader } from 'three'

const PERIODO = 768

// The quads face across the road; y in the drawing is height, z runs along the road.
function panel(rects: number[][]) {
  const positions: number[] = [], indices: number[] = []
  for (const [z0, z1, y0, y1] of rects) {
    const n = positions.length / 3
    positions.push(0, y0, z0, 0, y0, z1, 0, y1, z1, 0, y1, z0)
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(positions), 3)).setIndex(indices)
}

function polygons(shapes: number[][][]) {
  const positions: number[] = [], indices: number[] = []
  for (const points of shapes) {
    const n = positions.length / 3
    for (const [x, y] of points) positions.push(x, y, 0)
    for (let i = 1; i < points.length - 1; i++) indices.push(n, n + i, n + i + 1)
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(positions), 3)).setIndex(indices)
}

function tableroKm(ancho = 0.54, alto = 1.37, base = 1) {
  const radio = Math.min(0.055, ancho * 0.08)
  const puntos: [number, number][] = []
  for (const [y, x, inicio] of [[base + radio, -ancho / 2 + radio, Math.PI], [base + radio, ancho / 2 - radio, 1.5 * Math.PI], [base + alto - radio, ancho / 2 - radio, 0], [base + alto - radio, -ancho / 2 + radio, 0.5 * Math.PI]] as [number, number, number][]) {
    for (let i = 0; i <= 3; i++) {
      const a = inicio + i * Math.PI / 6
      puntos.push([y + radio * Math.sin(a), x + radio * Math.cos(a)])
    }
  }
  const positions = [0, base + alto / 2, 0], uvs = [0.5, 0.5], indices: number[] = []
  for (const [y, x] of puntos) {
    positions.push(x, y, 0)
    uvs.push(x / ancho + 0.5, (y - base) / alto)
  }
  for (let i = 0; i < puntos.length; i++) indices.push(0, i + 1, (i + 1) % puntos.length + 1)
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
    .setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)).setIndex(indices)
}

function posteKm(alto = 1) {
  const positions = [-0.045, 0, 0, 0.045, 0, 0, 0.045, alto, 0, -0.045, alto, 0]
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(positions), 3)).setIndex([0, 1, 2, 0, 2, 3])
}

export function roadside(compilar?: (o: Object3D) => Promise<unknown>) {
  const group = new Group(), matrix = new Matrix4()
  const flash = { uFuerza: { value: 0 } }
  const instanced = (geo: BufferGeometry, mat: MeshBasicMaterial, points: [number, number][], name = '') => {
    // Keep nearby instances together: a single 3 km-wide bound makes every repeat draw at every camera.
    const tramos = new Map<number, [number, number][]>()
    for (const p of points) {
      const k = Math.floor(p[1] / 192), tramo = tramos.get(k) ?? []
      tramo.push(p); tramos.set(k, tramo)
    }
    for (const tramo of tramos.values()) {
      const mesh = new InstancedMesh(geo, mat, tramo.length)
      mesh.name = name
      tramo.forEach(([x, z], i) => mesh.setMatrixAt(i, matrix.makeTranslation(x, 0, -z)))
      mesh.instanceMatrix.needsUpdate = true
      group.add(mesh)
    }
  }
  const make = (rects: number[][], color: number, points: [number, number][], reflector = false) => {
    const geo = panel(rects), mat = new MeshBasicMaterial({ color, side: DoubleSide })
    if (reflector) {
      mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, flash)
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPoste;')
          .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 poste = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    poste = instanceMatrix * poste;
  #endif
  vPoste = (modelMatrix * poste).xyz;`)
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPoste;\nuniform float uFuerza;')
          .replace('#include <color_fragment>', `#include <color_fragment>
  float destello = smoothstep(-24.0, -12.0, vPoste.z) * (1.0 - smoothstep(1.0, 7.0, vPoste.z));
  diffuseColor.rgb += vec3(1.15, 0.62, 0.19) * destello * uFuerza;`)
      }
      mat.customProgramCacheKey = () => 'poste-reflector-faro'
    }
    instanced(geo, mat, points)
  }
  const posts: [number, number][] = [], fences: [number, number][] = [], shrubs: [number, number][] = [], boards: [number, number][] = [], closeBoard: [number, number][] = []
  // Cover both ends of the 768 m wrap, including the full visible distance at either phase.
  for (let k = -1; k <= 2; k++) for (let i = 0; i < 64; i++) for (const side of [-1, 1]) {
    const y = k * PERIODO + i * 12
    if ((i + (side > 0 ? 3 : 0)) % 17 !== 0) posts.push([side > 0 ? 5.8 : -5.5, y])
    if ((i + (side > 0 ? 7 : 2)) % 13 > 1) fences.push([side > 0 ? 12 : -13, y])
    if ((i + (side > 0 ? 2 : 0)) % 5 !== 0) shrubs.push([side > 0 ? 9 : -9, y + (side > 0 ? 3 : 0)])
  }
  make([[-.09, .09, 0, 1.05]], 0xaaa69a, posts)
  make([[-.095, .095, .72, .88]], 0xe8c487, posts, true)
  make([[-.06, .06, 0, 1.25], [-6, 6, .4, .45], [-6, 6, .95, 1]], 0x47443e, fences)
  instanced(polygons([[[-1.2, 0], [-1, .48], [-.62, .66], [-.22, .52], [.16, .82], [.55, .68], [.9, .44], [1.15, 0]]]),
    new MeshBasicMaterial({ color: 0x242722, side: DoubleSide }), shrubs) // dark: lighter, they read as flat cut-outs (review V8)
  for (let k = -1; k <= 2; k++) for (let i = 0; i < 8; i++) {
    const z = k === 0 && i === 0 ? 7 : k * PERIODO + i * 96 + 48
    const board: [number, number] = [k === 0 && i === 0 ? -6 : i % 2 ? 9.5 : -9.5, z]
    if (k === 0 && i === 0) closeBoard.push(board)
    else boards.push(board)
  }
  instanced(posteKm(), new MeshBasicMaterial({ color: 0x77766d, side: DoubleSide }), boards)
  instanced(posteKm(0.5), new MeshBasicMaterial({ color: 0x77766d, side: DoubleSide }), closeBoard)
  const km = new TextureLoader().load('/vivo/kilometraje.svg')
  km.colorSpace = SRGBColorSpace
  instanced(tableroKm(), new MeshBasicMaterial({ map: km, side: DoubleSide }), boards, 'kilometraje')
  instanced(tableroKm(0.86, 2.2, 0.5), new MeshBasicMaterial({ map: km, side: DoubleSide }), closeBoard, 'kilometraje-cerca')

  // Sparse chapel silhouettes sit beyond opposite verges, framed by the front and rear portrait cuts.
  const landmarks = new Group()
  landmarks.name = 'hitos'
  const chapel = polygons([
    [[-4, 0], [-4, 4], [4, 4], [4, 0]], [[-4, 4], [0, 6.3], [4, 4]],
    [[1.2, 4], [3.2, 4], [3.2, 8], [1.2, 8]], [[1, 8], [2.2, 9.5], [3.4, 8]],
    [[2.1, 9.5], [2.3, 9.5], [2.3, 10.4], [2.1, 10.4]], [[1.8, 9.9], [2.6, 9.9], [2.6, 10.1], [1.8, 10.1]],
  ])
  const windows = polygons([
    [[-2.7, 1.4], [-1.8, 1.4], [-1.8, 2.7], [-2.7, 2.7]],
    [[-.5, 1.4], [.5, 1.4], [.5, 2.7], [-.5, 2.7]],
    [[1.7, 5.2], [2.7, 5.2], [2.7, 6.6], [1.7, 6.6]],
  ])
  const stone = new MeshBasicMaterial({ color: 0x47434a, side: DoubleSide })
  const glow = new MeshBasicMaterial({ color: 0xf0b66b, side: DoubleSide, toneMapped: false })
  for (const [x, z] of [[35, 38], [-30, -38]]) {
    const stop = new Group()
    stop.position.set(x, 0, z)
    stop.add(new Mesh(chapel, stone))
    const lit = new Mesh(windows, glow)
    lit.position.z = .02
    stop.add(lit)
    landmarks.add(stop)
  }
  group.add(landmarks)

  // Pre-painted transparent shop panels sit beyond the fence, in front of the treeline.
  new TextureLoader().load('/vivo/llantera.webp', (map) => {
    const tiendas = new Group()
    map.colorSpace = SRGBColorSpace
    const material = new MeshBasicMaterial({ map, color: 0xb8b8b8, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false })
    const positions: number[] = [], uvs: number[] = [], indices: number[] = []
    const addShop = (x0: number, z0: number, x1: number, z1: number, h: number, reverse: boolean) => {
      const n = positions.length / 3
      positions.push(x0, 0, z0, x1, 0, z1, x1, h, z1, x0, h, z0)
      uvs.push(reverse ? 1 : 0, 0, reverse ? 0 : 1, 0, reverse ? 0 : 1, 1, reverse ? 1 : 0, 1)
      indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
    }
    // Keep both shops clear of the truck silhouette and in front of the treeline cards (x 40 and -46). Stop 2 looks back over the
    // truck's left; stop 4 looks left toward the horizon.
    addShop(39, 21, 39, 49, 7, false)
    addShop(-45, -67, -45, -37, 8, true)
    const geo = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
      .setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)).setIndex(indices)
    for (let k = -1; k <= 2; k++) {
      const shop = new Mesh(geo, material)
      shop.name = 'llantera'
      shop.position.z = -k * PERIODO
      tiendas.add(shop)
    }
    // built before they are shown, so no frame waits for their shader
    const poner = () => group.add(...tiendas.children)
    if (compilar) compilar(tiendas).catch((e) => console.warn('[vivo] llantera', e)).finally(poner)
    else poner()
  })
  return Object.assign(group, {
    destello: (intensidad: number) => { flash.uFuerza.value = intensidad },
    activar: (activo: boolean) => { landmarks.visible = activo },
  })
}

export const roadsidePeriod = PERIODO
