// The models that come once the game starts and are never in the first load: the taco trailer behind the guardrail, the
// toll plaza, the tyre shop, the village beyond the fence and the trailer truck in the traffic. Each arrives by itself, the road does without the ones
// that never do, and what stands by the road shows first where it cannot be seen. The roadside's night is painted here as
// the rest of it is: an unlit texture times a light worked out once per vertex.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3, type Camera, type Object3D,
  type Scene, type Texture, type WebGLRenderer,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { crearAldea, fundir, MODELOS, venido } from './aldea'
import { marcarEje, rodar } from './ruedas'
import { alzada } from '../../lib/juegoPatrones'
import { altura, ATRAS, equis, ISLAS, PERIODO, PLAZA, PUESTO, TALLER, ARTE, ESPECTACULAR } from '../../lib/juegoOrilla'
import { BRAZO, partesCaseta, plazaGeo, POSTE_Z, CASETA_Z, TECHO } from '../../lib/juegoPlaza'

const SOL = new Vector3(-0.45, 0.75, 0.5).normalize()
const LUZ = { transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, fog: false, side: DoubleSide, forceSinglePass: true }

/** Shared roll-up rear door for the two box trucks. The plate panel is drawn separately from the neutral traffic plates. */
export const mapaCaja = () => {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 160 })
  const g = c.getContext('2d')!
  g.fillStyle = '#8c9597'; g.fillRect(0, 0, 128, 160)
  g.fillStyle = '#344148'; g.fillRect(5, 5, 118, 146)
  g.fillStyle = '#9aa2a3'; g.fillRect(10, 10, 108, 132)
  for (let y = 14; y < 139; y += 8) {
    g.fillStyle = '#566168'; g.fillRect(11, y, 106, 1.5)
    g.fillStyle = '#bac0bf'; g.fillRect(11, y + 2, 106, 1)
  }
  g.fillStyle = '#273238'; g.fillRect(96, 34, 5, 82); g.fillRect(91, 76, 15, 5)
  g.fillStyle = '#d4d8d5'; g.fillRect(92, 75, 8, 2)
  g.fillStyle = '#f0efe8'; g.fillRect(41, 114, 46, 22)
  g.strokeStyle = '#39434a'; g.lineWidth = 2; g.strokeRect(41, 114, 46, 22)
  g.fillStyle = '#e6a92f'; g.fillRect(12, 12, 11, 7); g.fillRect(105, 12, 11, 7)
  g.fillStyle = '#fff1b3'; g.fillRect(15, 14, 5, 3); g.fillRect(108, 14, 5, 3)
  g.save(); g.beginPath(); g.rect(11, 138, 106, 7); g.clip()
  for (let x = -8, i = 0; x < 132; x += 14, i++) {
    g.strokeStyle = i % 2 ? '#f0eee6' : '#c82e27'; g.lineWidth = 9
    g.beginPath(); g.moveTo(x, 148); g.lineTo(x + 14, 134); g.stroke()
  }
  g.restore()
  g.fillStyle = '#273137'; g.fillRect(8, 147, 112, 10)
  g.fillStyle = '#1e2528'; g.fillRect(25, 143, 13, 16); g.fillRect(90, 143, 13, 16)
  g.fillStyle = '#c72e25'; g.fillRect(11, 125, 16, 8); g.fillRect(101, 125, 16, 8)
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, anisotropy: 2 })
}

/** Three object UUIDs use Math.random; keep render-only additions out of the game's seeded traffic stream. */
let azarVisual = 0
export function conservarAzar<T>(crear: () => T): T {
  const original = Math.random
  Math.random = () => (++azarVisual * 0.6180339887498949) % 1
  try { return crear() } finally { Math.random = original }
}
/** The shop's model: the front of its blue sign, and the bulb hanging in each bay. */
const CARTEL = { x: [-1.8, 2.78], y: [4.94, 5.74], z: 1.99 }
const FOCOS = [new Vector3(-1.91, 3.04, 1.5), new Vector3(2.11, 3.02, 1.48)]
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

/** The shop's texture with a strip under it where the sign's name is painted, and its mesh made to match: the old
 * coordinates moved up, and one face laid over the blue board for the name. */
function rotulado(m: Mesh) {
  const vieja = (m.material as MeshBasicMaterial).map!, img = vieja.image as ImageBitmap
  const FRANJA = 90, k = img.height / (img.height + FRANJA)
  const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height + FRANJA })
  const g = c.getContext('2d')!
  g.drawImage(img, 0, 0)
  g.fillStyle = '#3f87d9'
  g.fillRect(0, img.height, img.width, FRANJA)
  g.fillStyle = '#f7f4ea'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '600 68px Archivo, system-ui, sans-serif'
  g.letterSpacing = '7px'
  g.fillText('LLANTERA', img.width / 2 + 3, img.height + FRANJA / 2 + 3, img.width - 20)
  const mapa = Object.assign(new CanvasTexture(c), { flipY: false, colorSpace: SRGBColorSpace, anisotropy: 8 })

  const de = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry
  const p = de.attributes.position, uv = de.attributes.uv, col = de.attributes.color, n = p.count
  const pos = new Float32Array((n + 6) * 3), uvs = new Float32Array((n + 6) * 2), colores = new Float32Array((n + 6) * 4)
  for (let i = 0; i < n; i++) {
    pos.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3)
    uvs.set([uv.getX(i), uv.getY(i) * k], i * 2)
    colores.set([1, 1, 1, col.itemSize === 4 ? col.getW(i) : 0], i * 4)
  }
  const { x: [x0, x1], y: [y0, y1], z } = CARTEL
  const esquinas = [[x0, y0, 0, 1], [x1, y0, 1, 1], [x1, y1, 1, k], [x0, y1, 0, k]]
  for (const [j, i] of [0, 1, 2, 0, 2, 3].entries()) {
    const [x, y, u, v] = esquinas[i]
    pos.set([x, y, z], (n + j) * 3)
    uvs.set([u, v], (n + j) * 2)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(pos, 3))
  geo.setAttribute('uv', new BufferAttribute(uvs, 2))
  geo.setAttribute('color', new BufferAttribute(colores, 4))
  return { geo, mapa }
}

const redondo = (map: Texture, cuantos: number) => {
  // one mesh for every glow by the road, tinted per instance
  const im = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, ...LUZ }), cuantos)
  im.frustumCulled = false
  im.renderOrder = 2
  return im
}

export function crearProps(
  renderer: WebGLRenderer, scene: Scene, cam: Camera, mundo: Group, enCarriles: Group,
  cargar: (u: string) => Promise<{ scene: Object3D }>, halo: (rgb: string, a: number) => Texture, portonMapa: Texture,
) {
  const plano = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2), frente = cam.quaternion
  const M = new Matrix4(), pos = new Vector3(), escala = new Vector3()
  const poner = (im: InstancedMesh, i: number, p: [number, number, number], giro: Quaternion, sx: number, sy = sx) =>
    im.setMatrixAt(i, M.compose(pos.set(...p), giro, escala.set(sx, sy, sx)))

  /** A glow of a prop's: its place in the prop, how it faces, its size and its light: the tint times `fuerza`, as it shows
   * on screen (scaled before the colour is made linear). */
  interface Foco { en: [number, number, number]; giro: Quaternion; sx: number; sy: number; color: Color }
  const foco = (en: [number, number, number], giro: Quaternion, sx: number, sy: number, rgb: string, fuerza: number): Foco => {
    const [r, g, b] = rgb.split(',').map((v) => (Number(v) * fuerza) / 255)
    return { en, giro, sx, sy, color: new Color().setRGB(r, g, b, SRGBColorSpace) }
  }
  /** A prop that comes by once a slice, `d` road metres into it, `largo` metres long. With `fundido` it fills in as it
   * arrives (`llegada`, a road position); without, it waits until it has been out of view. */
  interface Sitio { grupo: Group; d: number; largo: number; visto: boolean; focos: Foco[]; llegada: number; fundido?: { value: number } }
  const sitios: Sitio[] = []
  const luces = redondo(halo('255,255,255', 1), 64)
  for (let i = 0; i < 64; i++) luces.setColorAt(i, new Color())
  luces.count = 0
  let brazos: InstancedMesh | null = null, camion: InstancedMesh | null = null, portonCamion: InstancedMesh | null = null, alto = -1, pedido = false, llegados = 0
  let aldea: Awaited<ReturnType<typeof crearAldea>> | null = null, recorrido = 0, salto = 0
  const tinte = new Color()
  // a house's window and the pool in front of it
  const VENTANA_CASA = foco([0, 0, 0], frente, 1.5, 1.3, '255,176,84', 0.55), PATIO = foco([0, 0, 0], plano, 4.6, 4, '255,160,70', 0.42)

  const malla = (g: { scene: Object3D }) => {
    let m: Mesh | undefined
    g.scene.traverse((o) => { if (!m && (o as Mesh).isMesh) m = o as Mesh })
    return m!
  }

  /** Programs built and textures sent before the first frame that shows it. */
  async function preparar(algo: Object3D) {
    await renderer.compileAsync(algo, cam, scene)
    algo.traverse((o) => { const map = ((o as Mesh).material as MeshBasicMaterial | undefined)?.map; if (map) renderer.initTexture(map) })
  }
  async function plantar(grupo: Group, d: number, largo: number, focos: Foco[], funde = true) {
    const fundido = funde ? { value: 0 } : undefined
    if (fundido) grupo.traverse((o) => { const m = (o as Mesh).material as MeshBasicMaterial | undefined; if (m) fundir(m, fundido) })
    await preparar(grupo)
    grupo.visible = false
    mundo.add(grupo)
    sitios.push({ grupo, d, largo, visto: funde, focos, llegada: recorrido, fundido })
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
    const casa = new Mesh(geo, mat)
    casa.rotation.y = PUESTO.giro
    casa.position.set(equis(1, PUESTO.e), altura(1, PUESTO.e, PUESTO.d), 0)
    casa.updateMatrixWorld()
    const en = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(casa.matrix).toArray()
    const grupo = new Group()
    grupo.add(casa)
    // the glow round the window, the wall lamp, and the light on the ground in front
    return plantar(grupo, PUESTO.d, PUESTO.largo, [
      foco(en(0.06, 2.05, -0.2), frente, 3, 2.2, '255,170,80', 0.45),
      foco(en(1.5, 2.55, -0.3), frente, 1.3, 1.3, '255,170,80', 0.45),
      foco(en(0, 0.04, 1), plano, 5.4, 4.2, '255,170,80', 0.45),
    ])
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
    const focos: Foco[] = [], recto = new Quaternion()
    const luz = (en: [number, number, number], cara: Quaternion, sx: number, sy: number) => focos.push(foco(en, cara, sx, sy, '255,214,150', 0.45))
    for (let c = 0; c < 3; c++) {
      poner(casetas, c, [ISLAS[c], 0, CASETA_Z], recto, 1)
      const x = (ISLAS[c] + ISLAS[c + 1]) / 2
      // the pool under each lane's lamps, their glow, and the booth's window
      luz([x, 0.03, (TECHO.z0 + TECHO.z1) / 2], plano, 3.4, 13)
      luz([x, TECHO.bajo - 0.1, TECHO.z0 - 1.7], frente, 2.6, 1.5)
      luz([x, TECHO.bajo + 0.08, TECHO.z0 + 0.05], frente, 2, 0.9)
      luz([ISLAS[c] + 0.45, 1.9, CASETA_Z + 0.6], frente, 1.9, 1.7)
    }
    casetas.frustumCulled = brazos.frustumCulled = false
    const grupo = new Group()
    grupo.add(fijo, casetas, brazos)
    levantar(0)
    // its islands must not turn up round the truck
    return plantar(grupo, PLAZA.desde, PLAZA.hasta - PLAZA.desde, focos, false)
  }

  async function taller(g: { scene: Object3D }) {
    await document.fonts.load('600 68px Archivo').catch(() => [])
    const { geo: cruda, mapa } = rotulado(malla(g))
    // the two bulbs light the bays, the tyres and the front
    const geo = deNoche(cruda, (p, n) => {
      let c = p.z > 0 && p.y < 4.6 ? 0.16 : 0
      for (const f of FOCOS) {
        const hacia = f.clone().sub(p), d = hacia.length()
        c += 0.75 * Math.exp(-((d / 2.3) ** 2)) * (0.4 + 0.6 * Math.max(0, n.dot(hacia.normalize())))
      }
      return c
    })
    // the sign's name, lit evenly: its six corners are the last
    const col = geo.attributes.color
    for (let i = col.count - 6; i < col.count; i++) col.setXYZW(i, 0.85, 0.83, 0.78, 0)
    const casa = new Mesh(geo, material(mapa, 'taller', 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.86, 0.55), vColor.a);'))
    casa.rotation.y = TALLER.giro
    casa.position.set(equis(1, TALLER.e), altura(1, TALLER.e, TALLER.d), 0)
    casa.updateMatrixWorld()
    const en = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(casa.matrix).toArray()
    const grupo = new Group()
    grupo.add(casa)
    const focos = FOCOS.flatMap((f) => [
      foco(en(f.x, f.y, f.z + 0.6), frente, 1.7, 1.7, '255,196,110', 0.91),
      foco(en(f.x, 2, f.z + 0.7), frente, 3.6, 3, '255,160,70', 0.51),
      // the light they throw on the ground in front
      foco(en(f.x, 0.05, 5.6), plano, 6, 7, '255,180,95', 0.58),
    ])
    return plantar(grupo, TALLER.d, TALLER.radio, focos)
  }

  /** The billboard: its frame and its picture in one mesh, the picture drawn here from `ARTE` with the cover's file (the
   * band's name alone if that fails). Its own lamps light it. */
  async function cartel(g: { scene: Object3D }) {
    const portada = new Image()
    portada.src = ARTE.portada
    const hay = await portada.decode().then(() => true, () => false)
    await document.fonts.load('600 56px Archivo').catch(() => [])
    // the picture's rows 0 to 256, and a white strip under it for the frame
    const c = Object.assign(document.createElement('canvas'), { width: 512, height: 272 })
    const x = c.getContext('2d')!
    x.fillStyle = '#0c1122'; x.fillRect(0, 0, 512, 256)
    x.fillStyle = '#fff'; x.fillRect(0, 256, 512, 16)
    const [rx, ry, lado] = ARTE.recorte.map((v) => v * portada.width)
    if (hay) x.drawImage(portada, rx, ry, lado, lado, 0, 0, 256, 256)
    const medio = hay ? 384 : 256
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillStyle = '#f5ead2'; x.font = '600 56px Archivo, system-ui, sans-serif'
    ARTE.banda.forEach((palabra, i) => x.fillText(palabra, medio, 62 + i * 62, 236))
    x.fillStyle = '#ff453a'; x.font = '600 29px Archivo, system-ui, sans-serif'
    x.fillText(ARTE.aviso, medio, 206, 236)
    const mapa = Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, anisotropy: 8 })

    const m = malla(g), marco = deNoche(m.geometry, (p, n) => 0.14 + 0.18 * Math.max(0, n.y) + (p.y > 7 ? 0.1 : 0))
    const de = marco.index ? marco.toNonIndexed() : marco
    const p = de.attributes.position, col = de.attributes.color, n = p.count
    const pos = new Float32Array((n + 6) * 3), uvs = new Float32Array((n + 6) * 2), colores = new Float32Array((n + 6) * 3)
    for (let i = 0; i < n; i++) {
      pos.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3)
      uvs.set([0.5, 8 / 272], i * 2)
      colores.set([col.getX(i), col.getY(i), col.getZ(i)], i * 3)
    }
    // the picture on the panel, brighter under the lamps along its top
    const esquinas = [[-3, 4.2, 0, 0, 0.55], [3, 4.2, 1, 0, 0.55], [3, 7.2, 1, 1, 0.95], [-3, 7.2, 0, 1, 0.95]]
    for (const [j, i] of [0, 1, 2, 0, 2, 3].entries()) {
      const [ex, ey, u, v, luz] = esquinas[i]
      pos.set([ex, ey, 0.42], (n + j) * 3)
      uvs.set([u, (16 + v * 256) / 272], (n + j) * 2)
      colores.set([luz, luz, luz], (n + j) * 3)
    }
    // the legs give up `baja` and all above the walkway (3.5 and up) comes down whole, the feet left on the ground
    for (let i = 1; i < pos.length; i += 3) pos[i] -= ESPECTACULAR.baja * Math.min(1, pos[i] / 3.5)
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(pos, 3))
    geo.setAttribute('uv', new BufferAttribute(uvs, 2))
    geo.setAttribute('color', new BufferAttribute(colores, 3))
    const obra = new Mesh(geo, new MeshBasicMaterial({ map: mapa, vertexColors: true, side: DoubleSide, toneMapped: false }))
    obra.rotation.y = ESPECTACULAR.vuelta
    obra.scale.setScalar(ESPECTACULAR.escala)
    obra.position.set(equis(1, ESPECTACULAR.e), altura(1, ESPECTACULAR.e, ESPECTACULAR.d) - 0.08, 0)
    obra.updateMatrixWorld()
    const en = (ex: number, ey: number, ez: number) => new Vector3(ex, ey, ez).applyMatrix4(obra.matrix).toArray()
    const grupo = new Group()
    grupo.add(obra)
    return plantar(grupo, ESPECTACULAR.d, 3, [-2, 0, 2].map((ex) => foco(en(ex, 7.45 - ESPECTACULAR.baja, 0.95), frente, 1.3, 1, '255,226,170', 0.6)))
  }

  /** The trailer truck: one mesh, its wheels turned in the shader as the cars' are, its lamps' mask giving its own light. */
  async function trailero(g: { scene: Object3D }) {
    g.scene.updateMatrixWorld(true)
    const partes: BufferGeometry[] = []
    g.scene.traverse((o) => {
      const m = o as Mesh
      if (!m.isMesh) return
      // the model faces +z and the road goes toward -z, as the cars' own front does
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      geo.applyMatrix4(m.matrixWorld).rotateY(Math.PI)
      if (m.name === 'trailer') geo.computeVertexNormals()
      marcarEje(geo, /^rueda/.test(m.name))
      partes.push(geo)
    })
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 })
    rodar(mat)
    const ruedas = mat.onBeforeCompile
    mat.onBeforeCompile = (shader, r) => {
      ruedas.call(mat, shader, r)
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vColor.a * 1.8;')
    }
    mat.customProgramCacheKey = () => 'trailero'
    const im = new InstancedMesh(mergeGeometries(partes)!, mat, 1)
    im.frustumCulled = false
    im.setMatrixAt(0, new Matrix4())
    await preparar(im)
    im.count = 0
    enCarriles.add(im)
    camion = im
    portonCamion = conservarAzar(() => {
      const frente = new PlaneGeometry(2.56, 2.94), dorso = frente.clone()
      frente.translate(0, 1.83, 8.035); dorso.translate(0, 1.83, -8.035)
      const geo = mergeGeometries([frente, dorso])!
      const puerta = new InstancedMesh(geo, new MeshBasicMaterial({ map: portonMapa, toneMapped: false, fog: false, side: DoubleSide, alphaTest: 0.5, depthTest: true, depthWrite: false }), 1)
      puerta.frustumCulled = false
      puerta.renderOrder = 2
      puerta.count = 0
      return puerta
    })
    await preparar(portonCamion)
    enCarriles.add(portonCamion)
  }

  const giro = new Quaternion(), EJE = new Vector3(0, 0, 1)
  function levantar(a: number) {
    if (!brazos || a === alto) return
    alto = a
    giro.setFromAxisAngle(EJE, a * BRAZO.arriba)
    for (let c = 0; c < 3; c++) poner(brazos, c, [ISLAS[c], BRAZO.y, POSTE_Z], giro, 1)
    brazos.instanceMatrix.needsUpdate = true
  }

  /** The village: whichever of its models arrive, merged into one with what grows round it. */
  async function poblar() {
    const todos = await Promise.allSettled(MODELOS.map((m) => cargar(`/juego/${m}.glb`)))
    const modelos = Object.fromEntries(todos.flatMap((r, i) => (r.status === 'fulfilled' ? [[MODELOS[i], r.value.scene]] : [])))
    if (!Object.keys(modelos).length) throw new Error('no village')
    const a = await crearAldea(modelos)
    a.mover(recorrido, salto)
    await preparar(a.malla)
    a.llega(recorrido)
    mundo.add(a.malla)
    aldea = a
    if (todos.some((r) => r.status === 'rejected')) throw new Error('village incomplete')
  }

  /** Once a game has started. A model that fails only leaves the road without it. */
  async function pedir() {
    // a new game, the road back at its start: what has arrived is on it from the first metre, and the village goes on to
    // its next pass
    if (pedido) {
      salto += PERIODO
      for (const s of sitios) { s.visto = true; s.llegada = -1e9 }
      return aldea?.siempre()
    }
    pedido = true
    preparar(luces).then(() => mundo.add(luces))
    const traer = (nombre: string, armar: (g: { scene: Object3D }) => Promise<unknown>) =>
      cargar(`/juego/${nombre}.glb`).then(armar).then(() => { llegados++ }).catch((e) => console.warn('[juego] roadside models', nombre, e))
    await Promise.all([traer('tacos', remolque), traer('caseta', plaza), traer('llantera', taller), traer('trailer', trailero), traer('espectacular', cartel),
      poblar().then(() => { llegados++ }).catch((e) => console.warn('[juego] roadside models', 'aldea', e))])
  }

  /** `camino` metres of road have gone by. `quieto`: the barriers stand open. */
  function mover(camino: number, quieto: boolean) {
    let k = 0
    recorrido = camino
    /** One glow, `fuerza` 0 to 1 of its own light. */
    const alumbrar = (x: number, y: number, z: number, f: Foco, fuerza = 1) => {
      if (k >= 64) return
      poner(luces, k, [x, y, z], f.giro, f.sx, f.sy)
      luces.setColorAt(k++, tinte.copy(f.color).multiplyScalar(fuerza * fuerza))
    }
    for (const s of sitios) {
      const d = ((((s.d - camino + ATRAS) % PERIODO) + PERIODO) % PERIODO) - ATRAS
      s.grupo.position.z = -d
      s.visto ||= d > 240 || d < -30 - s.largo
      // passed, it is behind the camera: not drawn
      s.grupo.visible = s.visto && d < 240 && d > -30 - s.largo
      if (s.d === PLAZA.desde) levantar(quieto ? 1 : alzada(d))
      if (!s.grupo.visible) continue
      const ya = s.fundido ? (s.fundido.value = venido(camino, s.llegada)) : 1
      for (const f of s.focos) alumbrar(f.en[0], f.en[1], f.en[2] - d, f, ya)
    }
    if (aldea) {
      aldea.mover(camino, salto)
      aldea.cadaLuz(camino, salto, (l, d, ya) => {
        // the windows come up out of the haze, not all at once
        const f = ya * Math.min(1, (250 - d) / 70)
        alumbrar(l.en[0], l.en[1], l.en[2] - d, VENTANA_CASA, f)
        alumbrar(l.suelo[0], l.suelo[1], l.suelo[2] - d, PATIO, f)
      })
    }
    luces.count = k
    luces.instanceMatrix.needsUpdate = true
    if (luces.instanceColor) luces.instanceColor.needsUpdate = true
  }

  /** Whether the plaza stands on the road this time round: false until its models arrive and it has been out of view. */
  const hayPlaza = () => sitios.some((s) => s.d === PLAZA.desde && s.visto)

  return { pedir, mover, hayPlaza, camion: () => camion, porton: () => portonCamion, listos: () => llegados === 6 }
}
