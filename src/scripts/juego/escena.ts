// What the game draws: the live scene's sky and truck on the game's own road and roadside, seen from high behind. The truck stays put and the
// world slides sideways under it, because its bake, shadow and headlight pool are fixed in place.
import {
  AdditiveBlending, AgXToneMapping, Box3, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, HemisphereLight, InstancedMesh, Matrix4,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, SpotLight, SRGBColorSpace,
  TextureLoader, Vector3, WebGLRenderer, type Material, type Object3D, type Texture,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  CAJA_CABINA, cargarNoche, entornoProvisional, fusionar, ocluirCabina, ranurasDefensa, reflejarLunas, vidrios,
} from 'vivo-piezas'
import { crearCamino, crearCharco } from './camino'
import { crearCielo } from './cielo'
import { crearOrilla } from './orilla'
import { conservarAzar, crearProps, mapaCaja } from './props'
import { caminoRuedas, correrEje, esRueda, marcarEje, rodar } from './ruedas'
import { agregarSuelo } from '../../lib/vivoSuelo'
import { girarRuedas, materialEstela, montarRuedas, type Ruedas } from '../../lib/vivoRuedas'
import { hornearExterior, leerHorno, reservarExterior } from '../../lib/vivoHorno'
import { meterTira } from '../../lib/vivoMoldura'
import { crearSondeo, dprTelefono } from '../../lib/vivoSondeo'
import { CAMION, relDe, xCarril, type Cosa } from '../../lib/juegoPatrones'
import { escalaTrafico, MODELOS_TRAFICO, modeloTrafico, pinturaTrafico, PINTURAS } from '../../lib/juegoTrafico'
import { contrario, FACTOR_CAMINO } from '../../lib/juegoOrilla'

type V3 = [number, number, number]
const b2t = ([x, y, z]: V3) => new Vector3(x, z, -y) // Blender (Z up, +Y forward) -> three.js (Y up, -Z forward)
/** The middle lane, where the truck is drawn. */
const CENTRO_X = 1.72
const CUPO = 64

const lienzo = (n: number, pintar: (g: CanvasRenderingContext2D) => void) => {
  const c = Object.assign(document.createElement('canvas'), { width: n, height: n })
  pintar(c.getContext('2d')!)
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, anisotropy: 4 })
}
const halo = (rgb: string, a: number) => lienzo(64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, `rgba(${rgb},${a})`)
  r.addColorStop(0.45, `rgba(${rgb},${a * 0.45})`)
  r.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
})

/** The hood emblem's own triangles, seen from the front, as the face of a coin. */
function caraMoneda(emblema: Mesh) {
  const geo = emblema.geometry, p = geo.attributes.position, idx = geo.index!
  geo.computeBoundingBox()
  const b = geo.boundingBox!, c = b.getCenter(new Vector3()), ancho = b.max.x - b.min.x
  return lienzo(256, (g) => {
    const disco = (r: number, color: string) => { g.fillStyle = color; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill() }
    disco(127, '#0b0701')
    disco(119, '#ffd23f')
    disco(100, '#fff0a8')
    disco(94, '#1a1103')
    const k = 156 / ancho
    const letras = g.createLinearGradient(0, 60, 0, 196)
    letras.addColorStop(0, '#fff3b0')
    letras.addColorStop(1, '#ffbe1f')
    g.fillStyle = g.strokeStyle = letras
    g.lineWidth = 2.5
    g.beginPath()
    for (let i = 0; i < idx.count; i += 3) {
      const q = [0, 1, 2].map((j) => {
        const n = idx.getX(i + j)
        return [128 - (p.getX(n) - c.x) * k, 128 - (p.getY(n) - c.y) * k]
      })
      // one winding only, so that the faces add up to the letters' shape whatever their order
      if ((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0) q.reverse()
      g.moveTo(q[0][0], q[0][1]); g.lineTo(q[1][0], q[1][1]); g.lineTo(q[2][0], q[2][1]); g.closePath()
    }
    g.fill()
    g.stroke()
  })
}

/** One InstancedMesh per material of the meshes of a model that pass `filtro`, centred on x and z with the base at y 0. With `ruedan`, its
 * wheels turn (see ./ruedas.ts). */
function porMaterial(raiz: Object3D, cupo: number, filtro: (m: Mesh) => boolean = () => true, ruedan = false) {
  raiz.updateMatrixWorld(true)
  const grupos = new Map<Material, BufferGeometry[]>()
  raiz.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh || !filtro(m)) return
    const mat = m.material as Material
    if (!grupos.has(mat)) grupos.set(mat, [])
    const geo = m.geometry.clone().applyMatrix4(m.matrixWorld)
    if (ruedan) {
      marcarEje(geo, esRueda(m.name))
      if (esRueda(m.name)) rodar(mat)
    }
    grupos.get(mat)!.push(geo)
  })
  const partes = [...grupos].map(([mat, geos]) => ({ mat, geo: mergeGeometries(geos)! }))
  const caja = new Box3()
  for (const { geo } of partes) { geo.computeBoundingBox(); caja.union(geo.boundingBox!) }
  const c = caja.getCenter(new Vector3()), alto = caja.max.y - caja.min.y, ancho = caja.max.x - caja.min.x, largo = caja.max.z - caja.min.z
  return partes.map(({ mat, geo }) => {
    geo.translate(-c.x, -caja.min.y, -c.z)
    if (ruedan) correrEje(geo, -caja.min.y, -c.z)
    const im = new InstancedMesh(geo, mat, cupo)
    im.frustumCulled = false
    Object.assign(im.userData, { alto, ancho, largo })
    return im
  })
}

/** One ground card per vehicle: soft underbody shade with darker contact spots at the tyres. */
const mapaSombra = () => lienzo(128, (g) => {
  const mancha = (x: number, y: number, rx: number, ry: number, a: number) => {
    g.save()
    g.translate(x, y)
    g.scale(rx, ry)
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    r.addColorStop(0, `rgba(5,5,7,${a})`)
    r.addColorStop(0.46, `rgba(5,5,7,${a * 0.58})`)
    r.addColorStop(1, 'rgba(5,5,7,0)')
    g.fillStyle = r
    g.fillRect(-1, -1, 2, 2)
    g.restore()
  }
  mancha(64, 64, 53, 57, 0.4)
  for (const x of [25, 103]) for (const y of [16, 28, 100, 112]) mancha(x, y, 17, 15, 0.78)
})

/** Neutral simulation plates for traffic; the player's Veracruz plate remains on the player's own model. */
const mapaPlaca = (texto: string) => {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 64 })
  const g = c.getContext('2d')!
  g.fillStyle = '#22292c'; g.fillRect(0, 0, 128, 64)
  g.fillStyle = '#ece9df'; g.fillRect(3, 3, 122, 58)
  g.fillStyle = '#527f8b'; g.fillRect(7, 7, 14, 50)
  g.fillStyle = '#f1d37a'; g.beginPath(); g.arc(14, 20, 3, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#273137'; g.font = 'bold 18px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(texto, 74, 33)
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, anisotropy: 2 })
}

/** The live scene's glass lets its riders show through the rear window. The game has no riders or seats behind it, so here the pane
 * keeps the alpha it came with (smolship 2026-12-27). Call after `reflejarLunas`, whose patch this follows. */
function lunetaOscura(raiz: Object3D) {
  raiz.traverse((o) => {
    const mat = (o as Mesh).material as Material | undefined
    if (mat?.name !== 'web_vidrio' || mat.userData.oscura) return
    mat.userData.oscura = true
    const antes = mat.onBeforeCompile, clave = mat.customProgramCacheKey()
    mat.onBeforeCompile = (shader, renderer) => {
      antes.call(mat, shader, renderer)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat aVidrio = diffuseColor.a;')
        .replace('#include <opaque_fragment>', 'diffuseColor.a = aVidrio;\n#include <opaque_fragment>')
    }
    mat.customProgramCacheKey = () => 'oscura' + clave
  })
}

export async function crearEscena(canvas: HTMLCanvasElement, reducido: boolean) {
  const draco = new DRACOLoader().setDecoderPath('/vivo/draco/')
  draco.preload()
  const loader = new GLTFLoader().setDRACOLoader(draco)
  const cargar = (u: string) => loader.loadAsync(u)
  const texturas = new TextureLoader()
  const textura = (u: string) => texturas.loadAsync(u).then((t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t })

  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  let dpr = Math.min(devicePixelRatio, 2)
  renderer.setPixelRatio(dpr)
  renderer.toneMapping = AgXToneMapping
  renderer.outputColorSpace = SRGBColorSpace

  const scene = new Scene()
  scene.add(...crearCielo(scene))
  scene.environmentIntensity = 0.4

  const [datos, cabina, carroceria, carga, coches, chapa, horno] = await Promise.all([
    fetch('/vivo/vivo.json').then((r) => r.json()),
    cargar('/juego/cabina.glb'), cargar('/juego/carroceria.glb'), cargar('/juego/carga.glb'),
    Promise.all(MODELOS_TRAFICO.map((m) => cargar(m.archivo))),
    textura('/vivo/placa-veracruz.webp'),
    // the phone's baked light for the outside of the truck, at every screen size
    Promise.all(['horno', 'calido', 'oclu'].map((n) => leerHorno(`/vivo/exterior-${n}-p.bin`))),
  ])
  conservarAzar(() => coches[4].scene.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh) return
    m.geometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    m.geometry.computeVertexNormals()
  }))
  const [mate, calido, oclusion] = horno
  const radiancia = mate || calido ? new Map([...(mate ?? []), ...(calido ?? [])]) : null

  // ---- what stays: headlight pool, lights, truck and its shadow
  scene.add(crearCharco())
  const pivote = new Group(), troca = new Group() // the body rolls about its own centre line, not about x 0
  pivote.position.x = CENTRO_X
  troca.position.x = -CENTRO_X
  pivote.add(troca)
  scene.add(pivote)
  for (const f of datos.faros as { pos: V3; mira: V3 }[]) {
    const s = new SpotLight(0xffe2b0, 60, 70, 0.42, 0.55, 1.6)
    s.position.copy(b2t(f.pos)); s.target.position.copy(b2t(f.mira))
    scene.add(s, s.target)
  }
  scene.add(new HemisphereLight(0x223044, 0x0a0806, 0.25))
  if (datos.oclusion) CAJA_CABINA.setFromPoints([b2t(datos.oclusion.min), b2t(datos.oclusion.max)])

  const parte = (g: { scene: Object3D }) => g.scene.getObjectByName('camion')!
  const [cab, cuerpo, rack] = [parte(cabina), parte(carroceria), parte(carga)]

  // the pieces the game reuses, copied before the truck's meshes are merged away
  let emblema: Mesh | undefined, alienMalla: Object3D | undefined
  cuerpo.traverse((o) => { const m = o as Mesh; if (m.isMesh && (m.material as Material).name === 'pp_oro_marca') emblema = m })
  rack.traverse((o) => { if (/alien/.test(o.name) && !/red/.test(o.name)) alienMalla = o })
  const fresa = porMaterial(cuerpo, 4, (m) => /^pp_fresa/.test(m.name))
  const alienSuelto = alienMalla!.clone() // lying flat in the load: without the node's turn it stands
  alienSuelto.position.set(0, 0, 0)
  alienSuelto.rotation.set(0, 0, 0)
  const alien = porMaterial(alienSuelto, 4)

  vidrios(cab)
  fusionar(cab, () => false)
  ocluirCabina(cab)
  reflejarLunas(cab)
  lunetaOscura(cab)
  troca.add(cab)

  let ruedas: Ruedas = { giros: [], estelas: [] }
  for (const p of [cuerpo, rack]) { // the same steps the live scene takes with these two parts
    vidrios(p)
    p.getObjectByName('vest_banderin')?.removeFromParent()
    reservarExterior(p, radiancia, oclusion)
    p.traverse((o) => { if (((o as Mesh).material as Material | undefined)?.name === 'web_luz_calavera') o.userData.solo = true })
    if (p === rack) ruedas = montarRuedas(p, (giro) => fusionar(giro, () => false), materialEstela())
    fusionar(p, (o) => o.name.startsWith('giro_'), ranurasDefensa)
    ocluirCabina(p)
    hornearExterior(p, radiancia, oclusion, true)
    meterTira(p)
    reflejarLunas(p)
    lunetaOscura(p)
    troca.add(p)
  }
  // the rear plate, as placaWhatsApp.ts hangs it (without its link)
  const placa = new Mesh(new PlaneGeometry(0.58, 0.29), new MeshBasicMaterial({ map: chapa, color: 0xe6e1d3, toneMapped: false, transparent: true, alphaTest: 0.5 }))
  const soporte = new Mesh(new PlaneGeometry(0.6, 0.31), new MeshBasicMaterial({ color: 0x0b0b0c }))
  placa.position.set(CENTRO_X, 0.7, 2.01)
  soporte.position.set(CENTRO_X, 0.7, 2.004)
  troca.add(soporte, placa)
  const piso = new Group()
  agregarSuelo(piso, true)
  scene.add(piso)

  // ---- camera B: high behind, over the load
  const cam = new PerspectiveCamera(40, 1, 0.5, 320)
  const POS = b2t([CENTRO_X, -15.5, 9.6]), MIRA = b2t([CENTRO_X, 9, 0])
  cam.position.copy(POS)
  cam.lookAt(MIRA)
  const frente = cam.quaternion.clone() // coins and glows face the camera

  // ---- what moves sideways: the road, the roadside and everything on the lanes
  const mundo = new Group(), vias = crearCamino(), orilla = crearOrilla(), enCarriles = new Group()
  enCarriles.position.x = CENTRO_X
  mundo.add(vias, orilla.grupo, enCarriles)
  scene.add(mundo)
  const portonMapa = conservarAzar(mapaCaja)
  const props = crearProps(renderer, scene, cam, mundo, enCarriles, cargar, halo, portonMapa)

  // ---- what comes down the road: made once, moved every frame
  const sprite = (map: Texture, extra: object) => {
    const im = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, toneMapped: false, fog: false, side: DoubleSide, ...extra }), CUPO)
    im.frustumCulled = false
    return im
  }
  const LUZ = { transparent: true, depthWrite: false, blending: AdditiveBlending, forceSinglePass: true }
  const moneda = sprite(caraMoneda(emblema!), { alphaTest: 0.5 })
  const brillo = sprite(halo('255,200,60', 0.5), LUZ)
  brillo.renderOrder = 2
  // one white glow tinted per instance: the strawberry's and the alien's
  const brilloRaro = sprite(halo('255,255,255', 1), LUZ)
  const ROSA = new Color('rgb(255,90,150)'), VERDE = new Color('rgb(90,255,120)')
  const TINTES = PINTURAS.map((c) => new Color(c).multiplyScalar(1.16))
  const flotas = coches.map((g) => porMaterial(g.scene, CUPO / 4).map((im) => {
    const mat = im.material as MeshStandardMaterial
    if (mat.vertexColors || (!mat.emissiveMap && (mat.emissive?.getHex() ?? 0) === 0)) for (let i = 0; i < CUPO / 4; i++) im.setColorAt(i, TINTES[0])
    return im
  }))
  // the ordinary traffic models face down-road; the opposing model faces the truck.
  const faro = sprite(halo('255,238,205', 1), LUZ)
  const PLENO = new Color(1, 1, 1), TENUE = new Color('rgb(40%,38%,33%)') // the lamps, and the light they throw on the road
  const ROJO_LAMPARA = new Color(0xff281b), BLANCO_LAMPARA = new Color(0xfff0d4), NUCLEO_LAMPARA = new Color(0xffd9b8)
  const VIDRIO_TRASERO = new Color(0x29363d), NEGRO_BUMPER = new Color(0x242b2f)
  const { placas, porton } = conservarAzar(() => ({
    placas: ['XK-31-07', 'PL-82-14', 'QZ-58-23', 'NV-46-09', 'BK-73-15'].map((texto) => sprite(mapaPlaca(texto), { alphaTest: 0.5 })),
    porton: sprite(portonMapa, { alphaTest: 0.5, depthWrite: false }),
  }))
  for (const placa of placas) placa.renderOrder = 4
  porton.renderOrder = 2
  const sombra = sprite(mapaSombra(), { transparent: true, depthWrite: false, forceSinglePass: true })
  const lamparas = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), CUPO)
  lamparas.frustumCulled = false
  lamparas.renderOrder = 3
  sombra.renderOrder = 0
  const recta = (color: Color, x: number, y: number, rel: number, ancho: number, alto: number) => {
    if (lamparas.count >= CUPO) return
    lamparas.setColorAt(lamparas.count, color)
    poner(lamparas, x, y, rel, arriba, ancho, alto)
  }
  const lampara = (color: Color, x: number, y: number, rel: number, ancho: number, alto: number) => {
    if (lamparas.count + 2 > CUPO) return
    recta(color, x, y, rel, ancho, alto)
    recta(NUCLEO_LAMPARA, x, y, rel - 0.015, ancho * 0.34, alto * 0.4)
  }
  const dimensiones = (modelo: number) => {
    const { largo, ancho, alto } = flotas[modelo][0].userData as { largo: number; ancho: number; alto: number }
    const escala = escalaTrafico(modelo, largo, ancho)
    return { escala, largo: largo * escala, ancho: ancho * escala, alto: alto * escala }
  }
  for (let i = 0; i < 3; i++) faro.setColorAt(i, PLENO)
  for (let i = 0; i < 4; i++) brilloRaro.setColorAt(i, ROSA)
  const moviles = [moneda, brillo, brilloRaro, faro, sombra, lamparas, ...placas, porton, ...fresa, ...alien, ...flotas.flat()]
  enCarriles.add(...moviles)

  const M = new Matrix4()
  const pos = new Vector3(), escala = new Vector3(), arriba = new Quaternion(), plano = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
  const vuelto = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI)
  const poner = (im: InstancedMesh, x: number, y: number, rel: number, giro: Quaternion, sx: number, sy = sx) => {
    im.setMatrixAt(im.count++, M.compose(pos.set(x, y, -rel), giro, escala.set(sx, sy, sx)))
  }
  function colocar(s: number, cosas: readonly Cosa[]) {
    for (const im of moviles) im.count = 0
    const camion = props.camion(), portonCamion = props.porton()
    if (camion) camion.count = 0
    if (portonCamion) portonCamion.count = 0
    for (const c of cosas) {
      const rel = relDe(c, s), x = xCarril(c.carril)
      if (rel < (c.tipo === 'camion' ? -30 : -16) || rel > 200) continue
      if (c.tipo === 'camion') {
        if (!camion || camion.count) continue
        poner(camion, x, 0, rel, arriba, 1)
        if (portonCamion) poner(portonCamion, x, 0, rel, arriba, 1)
        if (sombra.count < CUPO) poner(sombra, x, 0.006, rel, plano, 2.9, CAMION.largo * 1.08)
        const placa = placas[(c.modelo + c.color + c.carril) % placas.length]
        for (const lado of [-1, 1]) if (placa.count < CUPO) poner(placa, x, 1.0, rel - lado * 8.065, arriba, 0.94, 0.46)
      } else if (c.tipo === 'coche') {
        const modelo = modeloTrafico(c), config = MODELOS_TRAFICO[modelo], flota = flotas[modelo]
        if (flota[0].count >= CUPO / 4) continue
        const { escala, largo, ancho, alto } = dimensiones(modelo)
        for (const im of flota) {
          if (im.instanceColor) im.setColorAt(im.count, TINTES[pinturaTrafico(c, cosas)])
          poner(im, x, 0.02, rel, vuelto, escala)
        }
        const placa = placas[(c.modelo + c.color + c.carril) % placas.length]
        if (modelo === 4 && porton.count < CUPO) {
          for (const lado of [-1, 1]) {
            poner(porton, x, alto * 0.49, rel - lado * (largo / 2 + 0.025), arriba, ancho * 0.92, alto * 0.76)
            if (placa.count < CUPO) poner(placa, x, 1.1, rel - lado * (largo / 2 + 0.055), arriba, 0.94, 0.46)
          }
        }
        if (config.sombra && sombra.count < CUPO) poner(sombra, x, 0.006, rel, plano, ancho * 1.12, largo * 1.16)
        if (config.lucesCola) {
          const cola = rel - largo / 2 + 0.06, y = Math.min(0.9, alto * 0.36) + 0.02
          const lampWidth = Math.min(0.46, Math.max(0.2, ancho * 0.18)), lampHeight = Math.min(0.2, Math.max(0.12, alto * 0.11))
          for (const lado of [-1, 1]) {
            lampara(ROJO_LAMPARA, x + lado * ancho * 0.36, y, cola, lampWidth, lampHeight)
          }
          const placaAncho = Math.min(0.82, ancho * 0.4), placaAlto = placaAncho * 0.5
          if (modelo !== 4 && placa.count < CUPO) poner(placa, x, Math.max(0.34, Math.min(0.58, alto * 0.26)), rel - largo / 2 - 0.035, arriba, placaAncho, placaAlto)
          if (modelo !== 4) {
            const ventana = rel - largo * (modelo === 2 ? 0.08 : 0.24)
            recta(VIDRIO_TRASERO, x, alto * 0.7, ventana, ancho * 0.44, alto * 0.2)
          }
          if (modelo === 2) {
            recta(NEGRO_BUMPER, x, Math.max(0.58, alto * 0.42), cola - 0.015, ancho * 0.82, 0.035)
            recta(NEGRO_BUMPER, x, 0.31, cola - 0.03, ancho * 0.88, 0.12)
          }
        }
      } else if (c.tipo === 'moneda') {
        if (moneda.count >= CUPO) continue
        poner(moneda, x, 0.95, rel, frente, 1.25)
        poner(brillo, x, 0.95, rel - 0.05, frente, 1.9)
      } else {
        const piezas = c.tipo === 'fresa' ? fresa : alien
        if (piezas[0].count >= 4) continue
        for (const im of piezas) poner(im, x, 0.45, rel, arriba, (c.tipo === 'fresa' ? 1.6 : 2.3) / im.userData.alto)
        if (brilloRaro.count < 4) {
          brilloRaro.setColorAt(brilloRaro.count, c.tipo === 'fresa' ? ROSA : VERDE)
          poner(brilloRaro, x, 1.3, rel + 0.3, frente, 2.7)
        }
      }
    }
    const viene = contrario(s)
    if (viene) {
      const x = viene.x - CENTRO_X
      const { escala, largo, ancho, alto } = dimensiones(0)
      if (flotas[0][0].count < CUPO / 4) for (const im of flotas[0]) {
        if (im.instanceColor) im.setColorAt(im.count, TINTES[3])
        poner(im, x, 0.02, viene.rel, arriba, escala)
      }
      if (sombra.count < CUPO) poner(sombra, x, 0.006, viene.rel, plano, ancho * 1.12, largo * 1.16)
      const frenteRel = viene.rel - largo / 2 + 0.06, alturaFaros = Math.min(0.9, alto * 0.36) + 0.02
      for (const lado of [-1, 1]) {
        lampara(BLANCO_LAMPARA, x + lado * ancho * 0.36, alturaFaros, frenteRel, 0.38, 0.17)
        faro.setColorAt(faro.count, PLENO)
        poner(faro, x + lado * ancho * 0.36, alturaFaros, frenteRel, frente, 1.05)
      }
      if (placas[0].count < CUPO) poner(placas[0], x, 0.55, viene.rel - largo / 2 - 0.035, arriba, Math.min(0.82, ancho * 0.4), Math.min(0.41, ancho * 0.2))
      faro.setColorAt(faro.count, TENUE)
      poner(faro, x, 0.05, viene.rel - 8, plano, 4, 12)
    }
    for (const im of [...moviles, ...(camion ? [camion] : []), ...(portonCamion ? [portonCamion] : [])]) {
      im.instanceMatrix.needsUpdate = true
      if (im.instanceColor) im.instanceColor.needsUpdate = true
    }
  }

  function ajustar() {
    const w = innerWidth, h = innerHeight
    renderer.setSize(w, h, false)
    cam.aspect = w / h
    // a narrow screen keeps the three lanes: at 390 x 844 the vertical angle is 68 degrees
    cam.fov = Math.max(40, (2 * Math.atan(0.3117 / cam.aspect) * 180) / Math.PI)
    cam.updateProjectionMatrix()
  }
  ajustar()

  const sondear = crearSondeo()
  const medida = { calls: 0, tris: 0, geometrias: 0, texturas: 0, dpr }

  /** `s` metres driven, `x` the truck's place across the road (0 is the middle lane), `ladeo` its body roll, `sacudida` the
   * crash shake left (1 to 0). */
  function dibujar(s: number, x: number, cosas: readonly Cosa[], t: number, ladeo: number, sacudida: number, enMarcha: boolean) {
    const camino = s * FACTOR_CAMINO
    caminoRuedas.value = camino
    mundo.position.x = -x
    vias.position.z = camino % datos.periodo
    orilla.mover(camino)
    props.mover(camino, reducido)
    girarRuedas(ruedas, camino, enMarcha)
    colocar(s, cosas)
    const vaiven = enMarcha && !reducido ? 1 : 0
    pivote.rotation.z = ladeo + vaiven * (0.004 * Math.sin(t * 1.9) + 0.002 * Math.sin(t * 4.3))
    pivote.position.y = vaiven * 0.008 * Math.sin(t * 7.1)
    cam.position.copy(POS)
    if (sacudida > 0 && !reducido) cam.position.x += 0.35 * sacudida * Math.sin(sacudida * 40), cam.position.y += 0.2 * sacudida * Math.sin(sacudida * 57)
    renderer.render(scene, cam)
    medida.calls = renderer.info.render.calls
    medida.tris = renderer.info.render.triangles
    medida.geometrias = renderer.info.memory.geometries
    medida.texturas = renderer.info.memory.textures
  }
  /** Fed each frame's time while playing: a phone that cannot hold 25 fps draws fewer pixels. */
  function sondeo(ms: number) {
    const mediana = sondear(0, true, true, ms)
    if (mediana === null) return
    const menos = dprTelefono(mediana, dpr)
    if (menos === null) return
    medida.dpr = dpr = menos
    renderer.setPixelRatio(dpr)
    ajustar()
    sondear.repetir()
  }

  scene.environment = await entornoProvisional(renderer)
  // every instance drawn once before the run, so no first coin or first alien stops a frame to build its program
  const muestra: Cosa[] = [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 0]].map(([modelo, color], i) => ({
    d: 30, carril: (i % 3) as 0 | 1 | 2, tipo: 'coche', modelo, color,
  }))
  muestra.push(...(['moneda', 'fresa', 'alien'] as const).map((tipo) => ({ d: 30, carril: 1, tipo, modelo: 0, color: 0 })))
  colocar(0, muestra)
  await renderer.compileAsync(scene, cam)
  orilla.subir(() => renderer.render(scene, cam))
  cargarNoche(renderer, scene).catch((e) => console.warn('[juego] night environment', e))

  return { dibujar, ajustar, sondeo, medida, cargarProps: props.pedir, propsListos: props.listos, hayPlaza: props.hayPlaza, hayCamion: () => props.camion() !== null }
}
