// The roadside's two modelled things, loaded once the game starts and never in the first load: the taco trailer behind the
// guardrail and the toll plaza. The road has neither until they arrive, and each shows first where it cannot be seen.
// Their night is painted here as the rest of the roadside's is: an unlit texture times a light worked out once per vertex.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  PlaneGeometry, Quaternion, Vector3, type Camera, type Object3D, type Scene, type Texture, type WebGLRenderer,
} from 'three'
import { alzada } from '../../lib/juegoPatrones'
import { altura, ATRAS, equis, ISLAS, PERIODO, PLAZA, PUESTO } from '../../lib/juegoOrilla'
import { BRAZO, partesCaseta, plazaGeo, POSTE_Z, CASETA_Z, TECHO } from '../../lib/juegoPlaza'

const SOL = new Vector3(-0.45, 0.75, 0.5).normalize()
const LUZ = { transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, fog: false, side: DoubleSide }
/** The taco trailer's serving window, in its model's metres. */
const VENTANA = { x: [-0.93, 1.05], y: [1.45, 2.35], z: [-1.9, -0.45] }

/** `geo` flat-shaded by the moon, plus what `calida` adds at a corner; the models' night mask stays in the alpha. */
function deNoche(geo: BufferGeometry, calida: (p: Vector3, n: Vector3) => number = () => 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone()
  g.computeVertexNormals()
  const p = g.attributes.position, n = g.attributes.normal, antes = g.attributes.color
  const col = new Float32Array(p.count * 4), q = new Vector3(), m = new Vector3()
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i)
    m.fromBufferAttribute(n, i)
    const luna = 0.16 + 0.3 * Math.max(0, m.dot(SOL)), c = calida(q, m)
    col.set([luna * 0.85 + c, luna * 0.9 + c * 0.66, luna + c * 0.36, antes && antes.itemSize === 4 ? antes.getW(i) : 0], i * 4)
  }
  g.setAttribute('color', new BufferAttribute(col, 4))
  g.deleteAttribute('normal')
  return g
}

/** The model's texture under that light. `luz` is shader code that may paint what gives light of its own over
 * `diffuseColor`, knowing the fragment's place in the model (`vLugar`) and the texture's own colour (`texel`). */
function material(map: Texture | null, clave: string, luz: string) {
  const mat = new MeshBasicMaterial({ map, vertexColors: true, toneMapped: false, side: DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vLugar;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLugar = position;')
    shader.fragmentShader = 'varying vec3 vLugar;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 texel = diffuseColor.rgb / max(vColor.rgb, vec3(0.001));
      ${luz}`)
  }
  mat.customProgramCacheKey = () => clave
  return mat
}

const redondo = (map: Texture, cuantos: number) => {
  const im = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, ...LUZ }), cuantos)
  im.frustumCulled = false
  im.renderOrder = 2
  return im
}

export function crearProps(
  renderer: WebGLRenderer, scene: Scene, cam: Camera, mundo: Group, cargar: (u: string) => Promise<{ scene: Object3D }>,
  halo: (rgb: string, a: number) => Texture,
) {
  const plano = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2), frente = cam.quaternion
  const M = new Matrix4(), pos = new Vector3(), escala = new Vector3()
  const poner = (im: InstancedMesh, i: number, p: [number, number, number], giro: Quaternion, sx: number, sy = sx) =>
    im.setMatrixAt(i, M.compose(pos.set(...p), giro, escala.set(sx, sy, sx)))

  /** A prop that comes by once a slice, `d` road metres into it, `largo` metres long. */
  interface Sitio { grupo: Group; d: number; largo: number; visto: boolean }
  const sitios: Sitio[] = []
  let brazos: InstancedMesh | null = null, alto = -1, pedido = false

  const malla = (g: { scene: Object3D }) => {
    let m: Mesh | undefined
    g.scene.traverse((o) => { if (!m && (o as Mesh).isMesh) m = o as Mesh })
    return m!
  }

  function remolque(g: { scene: Object3D }) {
    const m = malla(g), centro = new Vector3((VENTANA.x[0] + VENTANA.x[1]) / 2, (VENTANA.y[0] + VENTANA.y[1]) / 2, VENTANA.z[1])
    // the window's light falls on the wood and the counter round it, and on the table in front
    const geo = deNoche(m.geometry, (p, n) => {
      const hacia = centro.clone().sub(p), d = hacia.length()
      return 0.95 * Math.exp(-((d / 1.7) ** 2)) * (0.45 + 0.55 * Math.max(0, n.dot(hacia.normalize())))
    })
    const v = (a: number[]) => `${a[0].toFixed(2)}, ${a[1].toFixed(2)}`
    const mapa = (m.material as MeshBasicMaterial).map
    // inside the window: what is on the shelves under a warm lamp, brighter near its top
    const mat = material(mapa, 'remolque', `
      vec2 dx = vec2(${v(VENTANA.x)}), dy = vec2(${v(VENTANA.y)}), dz = vec2(${v(VENTANA.z)});
      if (vLugar.x > dx.x && vLugar.x < dx.y && vLugar.y > dy.x && vLugar.y < dy.y && vLugar.z > dz.x && vLugar.z < dz.y) {
        float arriba = smoothstep(dy.x, dy.y, vLugar.y), medio = 1.0 - abs(vLugar.x - (dx.x + dx.y) * 0.5) / (dx.y - dx.x);
        diffuseColor.rgb = mix(vec3(1.0, 0.46, 0.11), texel * vec3(11.0, 7.0, 4.0), 0.68) * (0.12 + 0.75 * arriba * arriba + 0.45 * medio);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.74, 0.4), vColor.a);`)
    const grupo = new Group(), casa = new Mesh(geo, mat)
    casa.rotation.y = PUESTO.giro
    casa.position.set(equis(1, PUESTO.e), altura(1, PUESTO.e, PUESTO.d), 0)
    casa.updateMatrixWorld()
    const luces = redondo(halo('255,170,80', 0.45), 3), en = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(casa.matrix).toArray()
    // the glow round the window, the wall lamp, and the light on the ground in front
    poner(luces, 0, en(0.06, 2.05, -0.2), frente, 3, 2.2)
    poner(luces, 1, en(1.5, 2.55, -0.3), frente, 1.3)
    poner(luces, 2, en(0, 0.04, 1), plano, 5.4, 4.2)
    grupo.add(casa, luces)
    sitios.push({ grupo, d: PUESTO.d, largo: PUESTO.largo, visto: false })
  }

  function plaza(g: { scene: Object3D }) {
    const m = malla(g), mapa = (m.material as MeshBasicMaterial).map
    const { caseta, brazo } = partesCaseta(m.geometry)
    // lit by the canopy from above and its own window from inside
    const casetas = new InstancedMesh(deNoche(caseta, (p, n) => 0.22 + 0.45 * Math.max(0, n.y) * (p.y > 1 ? 1 : 0)), material(mapa, 'caseta', `
      float vidrio = smoothstep(1.06, 1.3, texel.b / max(texel.r, 0.001)) * step(1.2, vLugar.y) * step(vLugar.y, 2.35);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.68, 0.32) * (0.2 + texel.g * 1.7), vidrio);`), 3)
    brazos = new InstancedMesh(deNoche(brazo, () => 0.75), material(mapa, 'brazo', ''), 3)
    const fijo = new Mesh(plazaGeo(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }))
    const luces = redondo(halo('255,214,150', 0.45), 12), recto = new Quaternion()
    for (let c = 0; c < 3; c++) {
      poner(casetas, c, [ISLAS[c], 0, CASETA_Z], recto, 1)
      const x = (ISLAS[c] + ISLAS[c + 1]) / 2
      // the pool under each lane's lamps, their glow, and the booth's window
      poner(luces, c * 4, [x, 0.03, (TECHO.z0 + TECHO.z1) / 2], plano, 3.4, 13)
      poner(luces, c * 4 + 1, [x, TECHO.bajo - 0.1, TECHO.z0 - 1.7], frente, 2.6, 1.5)
      poner(luces, c * 4 + 2, [x, TECHO.bajo + 0.08, TECHO.z0 + 0.05], frente, 2, 0.9)
      poner(luces, c * 4 + 3, [ISLAS[c] + 0.45, 1.9, CASETA_Z + 0.6], frente, 1.9, 1.7)
    }
    casetas.frustumCulled = brazos.frustumCulled = false
    const grupo = new Group()
    grupo.add(fijo, casetas, brazos, luces)
    sitios.push({ grupo, d: PLAZA.desde, largo: PLAZA.hasta - PLAZA.desde, visto: false })
  }

  const giro = new Quaternion(), EJE = new Vector3(0, 0, 1)
  function levantar(a: number) {
    if (!brazos || a === alto) return
    alto = a
    giro.setFromAxisAngle(EJE, a * BRAZO.arriba)
    for (let c = 0; c < 3; c++) poner(brazos, c, [ISLAS[c], BRAZO.y, POSTE_Z], giro, 1)
    brazos.instanceMatrix.needsUpdate = true
  }

  /** Once a game has started. A failure only means the road goes without them. */
  async function pedir() {
    if (pedido) return
    pedido = true
    try {
      const [tacos, caseta] = await Promise.all([cargar('/juego/tacos.glb'), cargar('/juego/caseta.glb')])
      remolque(tacos)
      plaza(caseta)
      levantar(0)
      // programs built and textures sent before the first frame that shows them
      for (const { grupo } of sitios) {
        await renderer.compileAsync(grupo, cam, scene)
        grupo.traverse((o) => { const map = ((o as Mesh).material as MeshBasicMaterial | undefined)?.map; if (map) renderer.initTexture(map) })
        grupo.visible = false
        mundo.add(grupo)
      }
    } catch (e) {
      console.warn('[juego] roadside models', e)
    }
  }

  /** `camino` metres of road have gone by. `quieto`: the barriers stand open. */
  function mover(camino: number, quieto: boolean) {
    for (const s of sitios) {
      if (!s.grupo.parent) continue
      const d = ((((s.d - camino + ATRAS) % PERIODO) + PERIODO) % PERIODO) - ATRAS
      s.grupo.position.z = -d
      s.visto ||= d > 240 || d < -30 - s.largo
      // passed, it is behind the camera: not drawn
      s.grupo.visible = s.visto && d < 240 && d > -30 - s.largo
      if (s.d === PLAZA.desde) levantar(quieto ? 1 : alzada(d))
    }
  }

  /** Whether the plaza stands on the road this time round: false until its models arrive and it has been out of view. */
  const hayPlaza = () => sitios.some((s) => s.d === PLAZA.desde && s.grupo.parent !== null && s.visto)

  return { pedir, mover, hayPlaza, listos: () => sitios.length === 2 && sitios.every((s) => s.grupo.parent !== null) }
}
