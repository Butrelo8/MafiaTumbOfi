// A four-road-period verge: its phase wraps independently of the 192 m baked road.
import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, SRGBColorSpace, TextureLoader } from 'three'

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

export function roadside() {
  const group = new Group(), matrix = new Matrix4()
  const flash = { uFuerza: { value: 0 } }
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
    // Keep nearby instances together: a single 3 km-wide bound makes every post and fence draw at every camera.
    const tramos = new Map<number, [number, number][]>()
    for (const p of points) {
      const k = Math.floor(p[1] / 192), tramo = tramos.get(k) ?? []
      tramo.push(p); tramos.set(k, tramo)
    }
    for (const tramo of tramos.values()) {
      const mesh = new InstancedMesh(geo, mat, tramo.length)
      tramo.forEach(([x, y], i) => mesh.setMatrixAt(i, matrix.makeTranslation(x, 0, -y)))
      mesh.instanceMatrix.needsUpdate = true
      group.add(mesh)
    }
  }
  const posts: [number, number][] = [], fences: [number, number][] = []
  // Cover both ends of the 768 m wrap, including the full visible distance at either phase.
  for (let k = -1; k <= 2; k++) for (let i = 0; i < 64; i++) for (const side of [-1, 1]) {
    const y = k * PERIODO + i * 12
    if ((i + (side > 0 ? 3 : 0)) % 17 !== 0) posts.push([side > 0 ? 5.8 : -5.5, y])
    if ((i + (side > 0 ? 7 : 2)) % 13 > 1) fences.push([side > 0 ? 12 : -13, y])
  }
  make([[-.09, .09, 0, 1.05]], 0xaaa69a, posts)
  make([[-.095, .095, .72, .88]], 0xe8c487, posts, true)
  make([[-.06, .06, 0, 1.25], [-6, 6, .4, .45], [-6, 6, .95, 1]], 0x665c4b, fences)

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
  const stone = new MeshBasicMaterial({ color: 0x51483d, side: DoubleSide })
  const glow = new MeshBasicMaterial({ color: 0xeaa75e, side: DoubleSide, toneMapped: false })
  for (const [x, z] of [[20, 50], [-20, -50]]) {
    const stop = new Group()
    stop.position.set(x, 0, z)
    stop.add(new Mesh(chapel, stone))
    const lit = new Mesh(windows, glow)
    lit.position.z = .02
    stop.add(lit)
    landmarks.add(stop)
  }
  group.add(landmarks)

  // One pre-painted, transparent strip: the shop is always beyond the fence, in front of the treeline.
  new TextureLoader().load('/vivo/llantera.webp', (map) => {
    map.colorSpace = SRGBColorSpace
    const material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false })
    const geo = panel([[-22, 22, 0, 11]])
    geo.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2))
    for (let k = -1; k <= 2; k++) {
      const shop = new Mesh(geo, material)
      shop.position.set(39, 0, -(100 + k * PERIODO))
      group.add(shop)
    }
  })
  return Object.assign(group, {
    destello: (intensidad: number) => { flash.uFuerza.value = intensidad },
    activar: (activo: boolean) => { landmarks.visible = activo },
  })
}

export const roadsidePeriod = PERIODO
