// The live scene at /escena: the truck sways in place while the road wraps under it.
// The console cut opens the rail. The cast and the next sightline stream after the first frame.
import {
  MathUtils, WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Object3D, Vector3, Color, AgXToneMapping, SRGBColorSpace,
  AnimationMixer, LoopPingPong, MeshStandardMaterial, MeshBasicMaterial, SpotLight, PointLight, HemisphereLight,
  PMREMGenerator, Box3, Matrix4, BufferGeometry, BufferAttribute, InstancedMesh, DataTexture, type Material, type Texture, type SkinnedMesh,
  TextureLoader, RepeatWrapping, SphereGeometry, BackSide, EquirectangularReflectionMapping, ClampToEdgeWrapping, DoubleSide, AdditiveBlending, Frustum,
  type InterleavedBufferAttribute,
} from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { aplicarVisibilidadReparto, desplazamientoVerticalPantalla, evaluar, fovVertical, esAngosto, parada, repartoVisible, requisitos, solicitudes, type Bounds2D, type Recurso, type V3 } from '../lib/vivoRuta'
import { leerHorno, hornearCabina, hornearReparto, hornearExterior, reservarExterior } from '../lib/vivoHorno'
import { roadside, roadsidePeriod } from './vivoRoadside'
import { placaWhatsApp } from './placaWhatsApp'
import { barridoPoste, atenuarBarrido } from '../lib/vivoBarrido'
import { agregarSuelo } from '../lib/vivoSuelo'
import { lejosDe } from '../lib/vivoSenales'
import { girarRuedas, materialEstela, montarRuedas, type Ruedas } from '../lib/vivoRuedas'
import { cargarPantallaRelease, preservarPantallaRelease } from '../lib/vivoPantalla'
import { crearMarcha } from '../lib/vivoMarcha'
import { derramarTablero } from '../lib/vivoTablero'
import { crearSondeo, dprTelefono, lento } from '../lib/vivoSondeo'
import { asentarFranja, crearVidrios, iluminarReparto, LUZ_BANDA, prepararRelleno } from './vivoParabrisas'
import { apagarCabinaEnCarga } from '../lib/vivoLuces'
import { bigoteSinBrillo } from '../lib/vivoBigote'
import { meterTira } from '../lib/vivoMoldura'
import { apagarColor, colorSoloDesdeFuera, type Caja } from '../lib/vivoColor'
import { crearCielo, reflejarEnVidrio } from '../lib/vivoCielo'

interface Datos {
  periodo: number; velocidad: number; carriles: { mismo: number[]; contrario: number[] }
  faros: { pos: V3; mira: V3 }[]
  domoZ?: number; lamparasZ?: number; oclusion?: { min: V3; max: V3 }
}

const b2t = ([x, y, z]: V3) => new Vector3(x, z, -y) // Blender (Z up, +Y forward) -> three.js (Y up, -Z forward)
const q = new URLSearchParams(location.search)
const FIJO = q.has('f')
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches
// phone tier, fixed before the context exists (antialias can't change later); the frame probe can only lower the DPR
const TELEFONO = matchMedia('(pointer: coarse)').matches || innerWidth < 700

/** The longest the canvas waits, after its first frame, for the screen cover and the HDR. */
const ESPERA_APARECER = 6000
/** The stills' fade to the live canvas (#lienzo's transition in escena.astro), and how long the dash sweep takes to come in after it. */
const FUNDIDO = 600
/** The longest the page waits for the files its first frame needs before it gives the scene up for the no-WebGL layout. */
const ESPERA_ARCHIVOS = 60000
const esperar = (ms: number) => new Promise<null>((r) => setTimeout(r, ms, null))
/** Lets the browser answer a touch or a scroll between two heavy steps of the setup. */
const respiro = () => esperar(0)

export async function arrancar() {
  const canvas = document.getElementById('lienzo') as HTMLCanvasElement
  const botones = [...document.querySelectorAll<HTMLButtonElement>('#escenas button')]
  const gl2 = document.createElement('canvas').getContext('webgl2')
  if (reducido || !gl2 || q.has('respaldo')) return respaldo() // ?respaldo: the no-WebGL path on purpose (revisar under SwiftShader)

  const t0 = performance.now()
  // the downloads start before the context and the environment map are built (~0.5 s of main thread at 390): the files travel
  // meanwhile, and the Draco decoder (a wasm the loader would fetch only once the first GLB is whole) arrives with them
  const draco = new DRACOLoader().setDecoderPath('/vivo/draco/')
  draco.preload()
  const loader = new GLTFLoader().setDRACOLoader(draco)
  const cargar = (u: string) => loader.loadAsync(u)
  const tex = new TextureLoader()
  const textura = (u: string) => tex.loadAsync(u).then((t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t })
  const descargas = Promise.all([
    fetch('/vivo/vivo.json').then((r) => r.json() as Promise<Datos>), cargar('/vivo/parada-cabina.glb'), cargar('/vivo/parada-brazos.glb'),
    leerHorno(`/vivo/cabina-horno-${TELEFONO ? 'p' : 'd'}.bin`), // the cabin's baked light (ticket 23); null = light it live
    ...['suelo', 'ancho', 'faros', 'arboles_der', 'arboles_izq'].map((n) => textura(`/vivo/${n}.webp`)),
  ])
  const descargaFresa = cargar('/vivo/parada-fresa.glb').catch((e) => { console.warn('[vivo] fresa', e); return null })
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: FIJO })
  // a lost context does not come back whole (the maps built on the GPU are gone): the stills take over
  let perdido = false
  canvas.addEventListener('webglcontextlost', () => { perdido = true; respaldo() })
  let dpr = Math.min(devicePixelRatio, TELEFONO ? 3 : 1.5) // a phone draws every pixel it has; the frame probe steps down if it cannot
  renderer.setPixelRatio(dpr)
  renderer.toneMapping = AgXToneMapping
  renderer.outputColorSpace = SRGBColorSpace
  const provisional = entornoProvisional(renderer) // while the files travel
  const scene = new Scene()
  const cielo = crearCielo(scene) // sky and fog (vivoCielo.ts)
  scene.add(cielo.cupula)
  scene.environmentIntensity = 0.4 // night map: a plain sky until the HDR arrives (cargarNoche); the studio RoomEnvironment needed 0.12
  const cam = new PerspectiveCamera(40, 1, 0.03, 320) // the fog is whole at NIEBLA.lejos

  // one of them failing or hanging left every stop on the first still: the stills of their own stops are better
  const llegadas = await Promise.race([descargas, esperar(ESPERA_ARCHIVOS)]).catch((e) => { console.error('[vivo] core files', e); return null })
  if (!llegadas) return respaldo()
  const [d, cabina, brazos, luzCab, ...horno] = llegadas
  await respiro()
  const SIN_LUCES = TELEFONO && !!luzCab // phones with the bake: the cabin is unlit, so no dome, dial light or face lamps to pay for

  const raiz = cabina.scene
  scene.add(raiz)
  const camion = raiz.getObjectByName('camion')!
  // what arrives with a late texture is compiled once the first frame is out (the lights and the map are all in by then)
  const primerCuadro = new Promise<unknown>((ok) => addEventListener('vivo-primer-cuadro', ok, { once: true }))
  const compilarTarde = (o: Object3D) => primerCuadro.then(() => listo(o))
  const placa = placaWhatsApp(camion, cam, canvas, () => actual === 3 && reposo, compilarTarde)
  vidrios(raiz)
  asentarFranja(camion, raiz)

  // live lights that travel with the truck: two headlamps, the cab dome (vivo.json gives world positions)
  raiz.updateMatrixWorld(true)
  const local = (p: V3) => camion.worldToLocal(b2t(p))
  for (const f of d.faros) {
    const s = new SpotLight(0xffe2b0, 60, 70, 0.42, 0.55, 1.6)
    s.position.copy(local(f.pos)); s.target.position.copy(local(f.mira))
    camion.add(s, s.target)
  }
  if (!SIN_LUCES) {
    const domo = new PointLight(0xffb070, 0.6, 2.5, 2)
    domo.position.copy(local([1.72, 0.2, d.domoZ ?? 2.05]))
    camion.add(domo)
  }
  // stop 4's cab lamps (Cycles: utileria.luz_costado 'cabina', moved 0.3 m in front of each face, owner 19:11; moved
  // again with the faces to the owner's placement 2026-11-19): live only while
  // stop 4 is the stop, faded with the move. Intensities in LAMPARAS (front row, rear row)
  const lamparas = (SIN_LUCES ? [] : [[1.33, 1.035], [2.08, 0.991], [1.33, -0.02], [2.111, -0.002]]).map(([x, y], k) => {
    const l = new PointLight(0xffbf80, 0, 1.6, 2)
    l.position.copy(local([x, y, d.lamparasZ ?? 2.12]))
    l.userData.base = LAMPARAS[k < 2 ? 0 : 1]
    l.userData.cabina = l.position.clone()
    // the rear pair has its own place and level while stop 2 looks in from outside
    l.userData.banda = k < 2 ? null : { base: TRASERA_BANDA.base, donde: local([x, y + TRASERA_BANDA.delante, d.lamparasZ ?? 2.12]) }
    camion.add(l)
    return l
  })
  let lamparasGan = 0
  const ponerLamparas = (enBanda: boolean) => {
    for (const l of lamparas) {
      const banda = enBanda ? l.userData.banda : null
      l.intensity = (banda ? banda.base : l.userData.base) * (enBanda ? LUZ_BANDA.lampara : 1) * lamparasGan
      l.position.copy(banda ? banda.donde : l.userData.cabina)
    }
  }
  scene.add(new HemisphereLight(0x223044, 0x0a0806, 0.25))

  // ---- the world: road3 as built, moved under the truck and wrapped every period as ruta.py does
  const vias = new Group()
  scene.add(vias)
  let verge: ReturnType<typeof roadside> | undefined
  vias.add(mundoHorneado(horno, cielo.fundir))
  scene.add(charcoFaros(horno[2]))
  // pole sweep on the truck: a real light only at the two poles nearest the cab, following the world
  // vivo.json's postes is [[0, 0, 0]] (luz_poste lives in the instanced w_farola collection; its matrix is never evaluated), which
  // put this 40 cd light at road level beside the cab: it was the beige of the seats and roof at stop 1. The lamps sit where
  // blender/mundo.py farolas() instances them: x 1.0, every 64 m from y -384, plus luz_poste's own (3.95, 8, 8.75).
  const posPostes = Array.from({ length: 18 }, (_, i) => b2t([4.95, -384 + 64 * i + 8, 8.75]))
  const postes = (SIN_LUCES ? [] : posPostes.slice(0, 2)).map(() => new PointLight(0xffbd70, 85, 20, 2))
  postes.forEach((p) => scene.add(p))

  const rigidos = new Set<Object3D>([raiz, camion, vias])
  // cab light pass: three has no occlusion, so the environment and the hemisphere fill the cab as if it had no roof (the
  // beige cab at stop 1, L* 20 against Cycles' 7.8). The truck comes as whole-truck meshes per material and the seats arrive
  // with the cast, so the occlusion is per fragment (ocluirCabina): inside the cab box the diffuse colour is scaled down. The
  // dash gets Cycles' cool screen light (luz_tablero, colour 0.55 0.75 1.0).
  if (!SIN_LUCES) {
    const tablero = new PointLight(new Color(0.55, 0.75, 1), TABLERO, 1.4, 2)
    tablero.position.copy(local([1.72, 1.0, 1.5]))
    camion.add(tablero)
  }
  // The windshield fringe keeps its own merged group under the truck.
  const flecos = new Group()
  camion.add(flecos)
  const flecoMats = /^pp_(terciopelo|fleco|oro_luz_1\.5|franja|franja_letra)$/
  const flecoPartes: Mesh[] = []
  camion.updateMatrixWorld(true)
  raiz.traverse((o) => { if (flecoMats.test(((o as Mesh).material as Material | undefined)?.name ?? '')) flecoPartes.push(o as Mesh) })
  for (const m of flecoPartes) flecos.attach(m)
  rigidos.add(flecos)
  await respiro()
  if (luzCab) console.info('[vivo] baked cabin meshes', hornearCabina(raiz, luzCab, TELEFONO, OCLUSION)) // the baked cabin light (ticket 23), before the static meshes merge
  await respiro()
  const pantalla = preservarPantallaRelease(raiz)
  const barrido = SIN_LUCES ? barridoCabina(raiz) : null
  const reflejos = { uPaso: { value: 1.75 }, uFuerza: { value: 0 } }
  const cristales = crearVidrios(camion) // ticket 44: before the glass merges
  cristales.agregar(raiz)
  const recuperados = new Set<Material>()
  for (const g of rigidos) for (const m of fusionar(g, (o) => rigidos.has(o))) recuperados.add(m)
  UNI_CABINA.uOcl.value = OCLUSION
  if (d.oclusion) CAJA_CABINA.setFromPoints([b2t(d.oclusion.min), b2t(d.oclusion.max)]) // in place: the uniforms hold its min / max
  ocluirCabina(raiz)
  const colorFuera = { value: 0 }
  colorSoloDesdeFuera(recuperados, colorFuera) // after ocluirCabina, which replaces the patch instead of chaining it
  reflejarLunas(raiz) // the cab keeps its own pieces of the rear window, drawn over the exterior's
  if (pantalla) derramarTablero(camion, pantalla) // ticket 47: the displays' light on the dash, after the other patches
  // the strawberry in stop 1's view belongs to the exterior, which streams later: a copy of its own covers until that attaches
  const fresa = (await Promise.race([descargaFresa, esperar(ESPERA_APARECER)]))?.scene.getObjectByName('camion')
  if (fresa) {
    fresa.name = 'fresa_temprana'
    fusionar(fresa, () => false)
    ocluirCabina(fresa)
    camion.add(fresa)
  }

  // The rail holds four cameras, cuts the first two legs and moves on the rear leg. DOM navigation owns aria-current.
  const sections = [...document.querySelectorAll<HTMLElement>('main section')]
  let actual = 0, progreso = 0, reposo = true, enBanda = false, paradaReparto = 0, luzReparto: ((parada: number) => void) | null = null
  const mira = new Vector3()
  let lens = parada(0, esAngosto()).lens
  const ir = (i: number) => { location.hash = sections[i].id }
  function avance() {
    const y = scrollY
    for (let i = 0; i < sections.length - 1; i++) {
      const a = sections[i].offsetTop, b = sections[i + 1].offsetTop
      if (y < b) return i + Math.max(0, Math.min(1, (y - a) / (b - a)))
    }
    return sections.length - 1
  }
  // What the camera shows: the requested view once everything it needs is on screen, else the last complete stop. Readiness is
  // per resource and only moves on a successful attach, so a failed download never advances the rail.
  let fijo = 0, objetivo = 0
  let mallasReparto: Mesh[] = [], mallasRepartoTecho: Mesh[] = [], repartoVisibleActual: boolean | undefined, repartoDibujado = false
  const mostrarMallasReparto = (visible: boolean) => {
    if (repartoVisibleActual === visible) return
    repartoVisibleActual = visible
    aplicarVisibilidadReparto(mallasReparto, visible, mallasRepartoTecho)
  }
  function riel(p: number, listo: boolean) {
    const v = evaluar(listo ? p : fijo, esAngosto())
    if (listo && v.reposo) fijo = v.actual
    progreso = listo ? p : fijo
    cam.position.copy(b2t(v.pos))
    mira.copy(b2t(v.mira))
    lens = v.lens
    actual = v.actual
    reposo = v.reposo
  }
  riel(0, true)

  // Prepare each cut once, and attach it only after compiling its materials.
  const mezclas: AnimationMixer[] = []
  const listo = async (o: Object3D) => {
    await compilar(o)
    const b = await moduloBloom
    if (b && (bloom || bloomPendiente)) await compilar(o, b)
  }
  const montarReparto = (g: GLTF, luz: typeof luzCab, tag: string) => {
    const grupo = g.scene.getObjectByName('camion')!
    vidrios(grupo)
    if (SIN_LUCES && luz) hornearReparto(grupo, luz, tag) // phones: the arms carry their baked light, nothing else lights the cast
    ocluirCabina(grupo)
    const animaciones = g.animations.map((c) => {
      const mz = new AnimationMixer(grupo.getObjectByName(`${c.name}_v5_rig`)!)
      const a = mz.clipAction(c)
      if (/diego/i.test(c.name)) a.setLoop(LoopPingPong, Infinity)
      a.play()
      return mz
    })
    return { grupo, animaciones }
  }
  const inicial = montarReparto(brazos, luzCab, 'brazos')
  camion.add(inicial.grupo)
  mezclas.push(...inicial.animaciones)
  const filaRotulo = [0, 3, 1, 4]
  // Each streamed resource is 'no' (not asked), 'curso', 'listo' (attached and compiled) or 'fallo'. A failure clears the in-flight
  // state and is not retried per frame: it is retried when the viewer navigates or enters a new stop (see reintentar).
  const estado: Record<Recurso, 'no' | 'curso' | 'listo' | 'fallo'> = { exterior: 'no', camino: 'no', reparto: 'no' }
  const cargadores: Record<Recurso, () => Promise<void>> = { exterior: cargarExterior, camino: cargarCamino, reparto: cargarReparto }
  // the cast is the one part the scene can do without (the opening's arms stay): once it has failed, the camera and the frame
  // probe stop waiting for it, also while it is being tried again
  let sinReparto = false
  function pedir(r: Recurso) {
    if (estado[r] !== 'no') return
    estado[r] = 'curso'
    cargadores[r]().then(() => { estado[r] = 'listo' }, (e) => { console.error('[vivo]', r, e); estado[r] = 'fallo'; sinReparto ||= r === 'reparto' })
  }
  const reintentar = () => { for (const r of Object.keys(estado) as Recurso[]) if (estado[r] === 'fallo') estado[r] = 'no' }
  addEventListener('hashchange', reintentar)
  const alcance = () => +(estado.exterior === 'listo') + +(estado.camino === 'listo') // legacy diagnostic: cuts streamed in
  const autos: { x: number; z: number; v: number; vQuiere: number; mismo: boolean; modelo: number; hueco: number; color: Color }[] = []
  const flotas: InstancedMesh[][] = [] // per car model, one InstancedMesh per merged material
  const cajasFlota: Box3[] = [] // model-local bounds, including the GLB's authored offset
  const M = new Matrix4(), GIRO = new Matrix4().makeRotationY(Math.PI)
  // gantry titles (public/vivo/letreros.png, one 170 px row per stop): the label shows the current stop's row, changed only on a
  // frame where no label copy is in the view, so a title never changes while you can read it
  const FILA = 170 / 1024
  const cajasRotulo: Box3[] = []
  let texRotulo: Texture | null = null, letreroVisto = actual, titulos: Mesh[] = []
  // one entry per sign along the road: it fades before it reaches the header's buttons (review V8: blank sign backs behind them)
  const senales: { g: Group; caja: Box3; alfa: number }[] = []
  const frustum = new Frustum(), cajaR = new Box3(), PV = new Matrix4()

  let ruedas: Ruedas = { giros: [], estelas: [] } // built with the streamed exterior
  let suelo: ReturnType<typeof agregarSuelo> | undefined

  // ---- loop
  const medida = { frameMs: [] as number[], renderMs: [] as number[], ttff: 0, calls: 0, tris: 0, ir, cargado: false, senales,
    fases: {} as Record<string, number>, dpr, telefono: TELEFONO, sondeo: '', bloom: false,
    clips: brazos.animations.map((c) => c.name), autos: 0, escena: scene, lamparas, cam, mira, mezclas,
    estado: () => ({ progreso, objetivo, actual, alcance: alcance(), reposo, lens, mira: mira.toArray(), listo: { ...estado }, cam: cam.position.toArray(), z: autos.map((a) => a.z), vias: vias.position.z, distancia: tiempo * d.velocidad, ruedas: ruedas.giros.map((g) => g.rotation.x), letrero: letreroVisto, lamparas: lamparas.map((l) => l.intensity) }) }
  ;(window as unknown as { __vivo: typeof medida }).__vivo = medida
  let antes = performance.now(), tiempo = 0, primero = true, quiereAntes = 0
  type Bloom = ReturnType<typeof import('../lib/vivoBloom').crearBloom>
  let bloom: Bloom | null = null
  let portadaRelease: Mesh | undefined, encuadreParada = -1, portadaPendiente = true, entornoPendiente = true, orillaPendiente = true, vaivenDesde = -1, visibleDesde = Infinity
  /** Measures with the truck at rest, as the still was shot: the ride's sway must not move the screen or the framing. */
  function enReposo<T>(medir: () => T) {
    const vaiven = [camion.rotation.x, camion.rotation.z, camion.position.y]
    camion.rotation.x = camion.rotation.z = camion.position.y = 0
    camion.updateMatrixWorld(true)
    const medida = medir()
    ;[camion.rotation.x, camion.rotation.z, camion.position.y] = vaiven
    camion.updateMatrixWorld(true)
    return medida
  }
  function ajustarEncuadre() {
    if (actual !== 0 || !portadaRelease) { cam.clearViewOffset(); return }
    const proyector = cam.clone() as PerspectiveCamera
    proyector.clearViewOffset()
    proyector.position.copy(cam.position)
    proyector.lookAt(mira)
    proyector.updateMatrixWorld(true)
    const release = portadaRelease, posiciones = release.geometry.attributes.position as BufferAttribute
    const bounds: Bounds2D = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
    enReposo(() => {
      for (let i = 0; i < posiciones.count; i++) {
        const p = release.localToWorld(new Vector3().fromBufferAttribute(posiciones, i)).project(proyector)
        const x = (p.x + 1) * innerWidth / 2, y = (1 - p.y) * innerHeight / 2
        bounds.left = Math.min(bounds.left, x); bounds.right = Math.max(bounds.right, x)
        bounds.top = Math.min(bounds.top, y); bounds.bottom = Math.max(bounds.bottom, y)
      }
    })
    // panels as they sit with stop 1 at rest (section top at the viewport top), so the offset holds while scrolling
    const enReposoCaja = (e: Element) => {
      const { left, top, right, bottom } = e.getBoundingClientRect()
      const dy = getComputedStyle(e).position === 'fixed' ? 0 : scrollY - (document.getElementById('cabina')?.offsetTop ?? 0)
      return { left, top: top + dy, right, bottom: bottom + dy }
    }
    // that copy also holds its place while the page starts to scroll (sticky): unpin it to read where it rests
    const fija = document.querySelector<HTMLElement>('#cabina .copia')!
    fija.style.position = 'static'
    const angosto = esAngosto(), copia = document.querySelector('#cabina .cuerpo')!
    const paneles = [...document.querySelectorAll('#cabina h2, #cabina .cuerpo, #cabina > a, #acciones, h1, #creditos, #escenas')]
      .filter((e) => !(angosto && e === copia)).map(enReposoCaja)
    // narrow: the -v still (390x844, card 240 px down) covers the screen, so the card goes where the still has it at this size, and
    // never under the copy (7 px gap, in place of the 16 above): all above that line counts as covered, also where the card starts higher
    if (angosto) paneles.push({ left: -Infinity, right: Infinity, top: -Infinity, bottom: Math.max(enReposoCaja(copia).bottom + 7, 240 * Math.max(innerWidth / 390, innerHeight / 844)) - 16 })
    fija.style.position = ''
    const desplazamiento = desplazamientoVerticalPantalla(bounds, paneles)
    if (desplazamiento) cam.setViewOffset(innerWidth, innerHeight, 0, -desplazamiento, innerWidth, innerHeight)
    else cam.clearViewOffset()
  }
  const marcha = crearMarcha(d.velocidad)
  /** Ticket 47: the instrument glass reads the road's speed. Only at stop 1 with the page at rest there, once the still has faded. */
  function vivirTablero(dt: number, vivo: boolean) {
    const pintar = portadaRelease?.userData.pintar
    if (!pintar || actual !== 0 || objetivo > 0.001 || vaivenDesde < 0) return
    const lectura = marcha.tic(tiempo - vaivenDesde - FUNDIDO / 1000, dt, vivo)
    if (lectura) pintar(lectura)
  }
  function ajustar() {
    const w = innerWidth, h = innerHeight
    renderer.setSize(w, h, false)
    bloom?.ajustar(w, h, dpr)
    cam.aspect = w / h
    riel(progreso, true) // crossing 600 px changes stop 1's pose: the screen's offset is measured from the new one
    cam.fov = fovVertical(lens, cam.aspect)
    cam.updateProjectionMatrix()
    cam.lookAt(mira)
    cam.updateMatrixWorld(true)
    ajustarEncuadre()
  }
  addEventListener('resize', ajustar)
  ajustar()
  const sondear = crearSondeo()
  let barridoActivo = true, barridoGan = 1
  // desktop only, after the first frames: the module is its own chunk and a phone never asks for it (?sinbloom: measuring aid).
  // The bloom draws into its own target, and every material is built for it, without blocking, before it is switched on: switched on
  // straight away, the next frame built them all again and waited for the links (seconds on Windows, review F2)
  const conBloom = !TELEFONO && !q.has('sinbloom')
  let bloomPendiente = conBloom
  const moduloBloom = !conBloom ? Promise.resolve(null) : primerCuadro
    .then(() => import('../lib/vivoBloom')).then((m) => m.crearBloom(renderer, scene, cam, innerWidth, innerHeight, dpr))
    .catch((e) => { console.warn('[vivo] bloom', e); return null })
  moduloBloom.then(async (b) => {
    if (!b) return
    await compilar(scene, b)
    await calentar(renderer, () => b.render()) // the passes' own shaders
    b.ajustar(innerWidth, innerHeight, dpr)
    bloom = b
  }).catch((e) => console.warn('[vivo] bloom', e)).finally(() => { bloomPendiente = false })

  /** Builds the programs that will draw `o` on the screen, or into the bloom's target, and resolves once they have linked. The
   * programs are taken at once: three's own compileAsync asks each material for its current one, which the frames drawn meanwhile
   * switch back. */
  function compilar(o: Object3D, destino?: Bloom) {
    const antes = renderer.getRenderTarget()
    if (destino) renderer.setRenderTarget(destino.destino)
    // every program of each material: a see-through, two-sided one has one per side
    const programas = [...renderer.compile(o, cam, scene)].flatMap((m) => [...(renderer.properties.get(m) as { programs: Map<string, Programa> }).programs.values()])
    renderer.setRenderTarget(antes)
    return enlazados(renderer, programas)
  }

  const cabecera = () => [document.querySelector('h1'), document.getElementById('acciones')].map((e) => e!.getBoundingClientRect())
  let tapas = cabecera()
  addEventListener('resize', () => { tapas = cabecera() })
  void document.fonts.ready.then(() => { tapas = cabecera() })
  function apartarSenales() {
    for (const s of senales) {
      cajaR.copy(s.caja).translate(vias.position)
      const alfa = actual > 0 ? Math.min(1, lejosDe(cajaR, cam, tapas, innerWidth, innerHeight) / 60) : 1
      if (alfa === s.alfa) continue
      s.alfa = alfa
      s.g.visible = alfa > 0
      s.g.traverse((o) => { const m = (o as Mesh).material as Material | undefined; if (m) m.opacity = alfa })
    }
  }

  function cuadro(ahora: number) {
    if (perdido) return
    const dt = Math.min(0.05, (ahora - antes) / 1000)
    if (medida.frameMs.length > 4000) medida.frameMs.length = medida.renderMs.length = 0
    medida.frameMs.push(ahora - antes)
    antes = ahora
    const vivo = !FIJO && !reducido
    if (vivo) tiempo += dt
    // world and cast
    const z = (tiempo * d.velocidad) % d.periodo
    vias.position.z = z
    if (verge) verge.position.z = (tiempo * d.velocidad) % roadsidePeriod
    girarRuedas(ruedas, tiempo * d.velocidad, vivo) // the unwrapped distance: the road's wrap must not jump a wheel
    if (vivo) {
      // the ride eases in once the canvas shows: its first frames sit where the still does
      const k = vaivenDesde < 0 ? 0 : MathUtils.smoothstep(tiempo - vaivenDesde, 0, 3)
      camion.rotation.z = k * (0.004 * Math.sin(tiempo * 1.9) + 0.002 * Math.sin(tiempo * 4.3))
      camion.rotation.x = k * 0.0025 * Math.sin(tiempo * 1.3 + 1)
      camion.position.y = k * 0.008 * Math.sin(tiempo * 7.1)
    }
    for (const m of mezclas) m.setTime(FIJO ? 0 : tiempo)
    // the two poles nearest the cab carry a real light (no allocation per frame)
    let a0 = -1, a1 = -1
    for (let i = 0; i < posPostes.length; i++) {
      const di = Math.abs(posPostes[i].z + z)
      if (a0 < 0 || di < Math.abs(posPostes[a0].z + z)) { a1 = a0; a0 = i } else if (a1 < 0 || di < Math.abs(posPostes[a1].z + z)) a1 = i
    }
    ;[a0, a1].forEach((k, i) => { if (k >= 0 && postes[i]) postes[i].position.copy(posPostes[k]).setZ(posPostes[k].z + z) })
    let fuerzaTablero = 0
    if (a0 >= 0) {
      const paso = barridoPoste(posPostes[a0].z + z + 1)
      barridoGan = atenuarBarrido(barridoGan, barridoActivo, dt)
      fuerzaTablero = paso.fuerza * barridoGan
      if (barrido) barrido.uPaso.value = paso.x
      reflejos.uPaso.value = paso.x
      reflejos.uFuerza.value = paso.fuerza * barridoGan
      verge?.destello(paso.fuerza * barridoGan)
    }
    // traffic
    for (const a of autos) {
      if (vivo) a.z -= a.v * dt
      if (a.mismo ? a.z < -420 : a.z > 140) reciclar(a, false)
    }
    // Native scrolling drives the rail, directly: no damping, so a jump never flies through the sections in between
    objetivo = avance()
    const quiere = Math.round(objetivo)
    if (quiere !== quiereAntes) { quiereAntes = quiere; reintentar() }
    if (!primero) {
      // A direct jump starts all required resources; otherwise load one next-cut resource at a time.
      for (const r of solicitudes(objetivo, estado)) pedir(r)
    }
    riel(objetivo, requisitos(objetivo).every((r) => estado[r] === 'listo' || (r === 'reparto' && sinReparto)))
    if (mallasReparto.length) mostrarMallasReparto(repartoVisible(actual, reposo, repartoDibujado))
    // the dash sweep is a strip of the cabin view (from outside it painted a tan slab over the windshield's black border), and it
    // waits for the still to finish fading out; frozen (?f, how the stills are shot) it is off
    if (barrido) barrido.uFuerza.value = actual === 0 && !FIJO ? fuerzaTablero * MathUtils.clamp((performance.now() - visibleDesde - FUNDIDO) / FUNDIDO, 0, 1) : 0
    colorFuera.value = actual === 0 ? 0 : 1
    if ((actual === 1) !== enBanda) { enBanda = actual === 1; cristales.poner(enBanda); ponerLamparas(enBanda) } // stop 2 only: clear glass and a lit band
    if (actual !== paradaReparto) { paradaReparto = actual; luzReparto?.(actual) }
    const ganA = actual === 0 || actual === 1 ? 1 : 0
    if (lamparasGan !== ganA) {
      lamparasGan = FIJO || reducido ? ganA : ganA > lamparasGan ? Math.min(ganA, lamparasGan + dt / 0.6) : Math.max(ganA, lamparasGan - dt / 0.6)
      ponerLamparas(enBanda)
    }
    const aspecto = cam.aspect
    cam.fov = fovVertical(lens, aspecto)
    cam.updateProjectionMatrix()
    cam.lookAt(mira)
    cam.updateMatrixWorld()
    if (encuadreParada !== actual) { encuadreParada = actual; ajustarEncuadre() }
    frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    for (let modelo = 0; modelo < flotas.length; modelo++) {
      let visibles = 0
      for (const a of autos) if (a.modelo === modelo) {
        M.makeTranslation(a.x, 0, a.z)
        if (!a.mismo) M.multiply(GIRO)
        if (!frustum.intersectsBox(cajaR.copy(cajasFlota[modelo]).applyMatrix4(M))) continue
        for (const im of flotas[modelo]) {
          im.setMatrixAt(visibles, M)
          if (im.instanceColor) im.setColorAt(visibles, a.color)
        }
        visibles++
      }
      for (const im of flotas[modelo]) {
        im.count = visibles
        if (visibles) {
          im.instanceMatrix.needsUpdate = true
          if (im.instanceColor) im.instanceColor.needsUpdate = true
        }
      }
    }
    placa.revisar()
    vivirTablero(dt, vivo)
    for (const t of titulos) t.visible = !(actual === 0 && esAngosto()) // stop 1, narrow: the header covers where it passes, and it read as broken text behind the buttons
    apartarSenales()
    if (texRotulo && letreroVisto !== actual) {
      if (!cajasRotulo.some((b) => frustum.intersectsBox(cajaR.copy(b).translate(vias.position)))) {
        letreroVisto = actual
        texRotulo.offset.y = 1 - (filaRotulo[actual] + 1) * FILA
      }
    }
    cielo.poner(!!bloom)
    suelo?.poner(!!bloom)
    const r0 = performance.now()
    if (bloom) bloom.render(); else renderer.render(scene, cam)
    medida.renderMs.push(performance.now() - r0)
    if (mallasReparto.length && !repartoDibujado) {
      repartoDibujado = true
      for (const m of mallasReparto) m.frustumCulled = true
    }
    medida.calls = bloom ? bloom.medida.calls : renderer.info.render.calls
    medida.tris = bloom ? bloom.medida.tris : renderer.info.render.triangles
    medida.bloom = !!bloom
    // Probe each settled stop after the cast arrives, including visits in reverse; not while a resource is still loading.
    const med = sondear(actual, (medida.cargado || sinReparto) && !bloomPendiente && !Object.values(estado).includes('curso'), reposo, medida.frameMs.at(-1)!)
    if (med !== null) {
      medida.sondeo = `mediana ${med.toFixed(1)} ms`
      // the DPR to step down to, or null. Only past a 30 fps cap (Low Power Mode): a phone one notch at a time, a desktop straight to 1
      const escalon = TELEFONO ? dprTelefono(med, dpr) : lento(med) ? Math.min(dpr, 1) : null
      if (escalon !== null && !FIJO && bloom) {
        // the cheaper step first: bloom off, the next settled stop is probed again
        bloom.dispose(); bloom = null; medida.bloom = false
        medida.sondeo += ' -> sin bloom'
      } else if (escalon !== null && !FIJO) {
        dpr = escalon; renderer.setPixelRatio(dpr); ajustar(); medida.dpr = dpr
        medida.sondeo += ` -> dpr ${dpr}`
        if (dpr <= 1) {
          postes.forEach((p) => (p.visible = false))
          barridoActivo = false
          verge?.activar(false)
          medida.sondeo += ', sin postes'
        }
        if (TELEFONO) sondear.repetir() // the same stop again, at the new size
      }
    }
    if (primero) {
      primero = false
      medida.ttff = performance.now()
      document.documentElement.dataset.listo = '1'
      console.info('[vivo] first frame', Math.round(medida.ttff), 'ms; load', Math.round(medida.ttff - t0))
      dispatchEvent(new Event('vivo-primer-cuadro'))
      requestAnimationFrame(() => cargarNoche(renderer, scene).catch((e) => console.warn('[vivo] night environment', e)).finally(() => { entornoPendiente = false }))
      const orilla = roadside(listo)
      orilla.destello(reflejos.uFuerza.value)
      orilla.activar(barridoActivo)
      listo(orilla).catch((e) => console.warn('[vivo] orilla', e)).finally(() => { verge = orilla; scene.add(orilla); orillaPendiente = false })
      cargarPantallaRelease(pantalla, cam, renderer, scene, TELEFONO, marcha.inicial, enReposo, (superficie) => {
        portadaRelease = superficie
        ajustarEncuadre()
      }, listo).catch((e) => console.warn('[vivo] pantalla', e)).finally(() => { portadaPendiente = false })
      // a file that never settles must not leave the viewer on the still: past this the scene shows as it is
      setTimeout(() => { portadaPendiente = entornoPendiente = orillaPendiente = false }, ESPERA_APARECER)
    }
    // the canvas shows once it looks like the still under it: at stop 1 the screen cover sets the framing and the HDR lights the metal
    if ((!portadaPendiente && !entornoPendiente && !orillaPendiente) || actual !== 0) {
      canvas.classList.add('listo')
      if (vaivenDesde < 0) { vaivenDesde = tiempo; visibleDesde = performance.now() }
    }
    requestAnimationFrame(cuadro)
  }
  scene.environment = await provisional // before the compile: the materials are built once, with a map in place
  // compile every material now, not only the first stop's frustum: the first move to the side stop hitched 346 ms (390 CPU x4)
  await renderer.compileAsync(scene, cam)
  requestAnimationFrame(cuadro)

  async function cargarReparto() {
    const [caras, luzRep] = await Promise.all([import('./vivoCaras'), SIN_LUCES ? leerHorno('/vivo/cabina-horno-reparto-p.bin') : null])
    // a phone draws the cast unlit, from its bake: without it the riders would swap in dark. Fail before the 4 MB download and keep the arms
    if (SIN_LUCES && !luzRep) throw new Error('missing cast bake cabina-horno-reparto-p.bin')
    const reparto = await caras.cargarCaras(renderer, draco, TELEFONO, q.get('caras') === 'webp')
    const { grupo, animaciones } = montarReparto(reparto, luzRep, 'reparto')
    if (!SIN_LUCES) {
      bigoteSinBrillo(grupo, 'manager_v5') // the driver
      prepararRelleno(grupo)
    }
    await listo(reparto.scene)
    luzReparto = iluminarReparto(camion, grupo, SIN_LUCES)
    luzReparto(actual) // a cold jump can reach stop 2 or 4 before this streamed cast is attached
    mallasReparto = []
    grupo.traverse((o) => { if ((o as Mesh).isMesh && o.visible) mallasReparto.push(o as Mesh) })
    mallasRepartoTecho = mallasReparto.filter((m) => ['manager_v5', 'diego_v5', 'hector_v5_decal_estrellas'].includes(m.name))
    repartoVisibleActual = undefined
    // the next frame draws every rider, in view or not, before any is hidden: a mesh's first draw uploads its geometry and skins
    // every vertex for its bounds (~0.4 s on a slow phone), which would otherwise land on the first frame after leaving the roof
    for (const m of mallasReparto) m.frustumCulled = false
    caras.subirCaras(renderer, grupo) // upload every rider texture before any hidden mesh is shown
    inicial.grupo.removeFromParent()
    camion.add(grupo)
    mezclas.splice(0, mezclas.length, ...animaciones)
    medida.clips = reparto.animations.map((c) => c.name)
    medida.fases.reparto = performance.now()
    medida.cargado = true
  }

  async function cargarExterior() {
    const t = TELEFONO ? 'p' : 'd'
    // the outside stops' baked light (ticket 40), streamed with the cuts: matte radiance, warm bounce, occlusion; null = light them live
    const [mate, calido, oclusion, exterior] = await Promise.all([leerHorno(`/vivo/exterior-horno-${t}.bin`), leerHorno(`/vivo/exterior-calido-${t}.bin`), leerHorno(`/vivo/exterior-oclu-${t}.bin`), Promise.all(['carroceria', 'carga'].map((n) => cargar(`/vivo/parada-${n}.glb`)))])
    const radiancia = mate || calido ? new Map([...(mate ?? []), ...(calido ?? [])]) : null
    for (const [i, g] of exterior.entries()) {
      const parte = g.scene.getObjectByName('camion')!
      const zona: 'trasera' | 'carga' = i === 0 ? 'trasera' : 'carga'
      parte.getObjectByName('vest_banderin')?.removeFromParent() // the old truck's dash pennant: on this one it floats outside the windshield
      vidrios(parte)
      cristales.agregar(parte)
      prepararReflejoExterior(parte, zona)
      reservarExterior(parte, radiancia, oclusion)
      // the rear plate's hover flash drives this material: keep the tail lights out of the static merge
      parte.traverse((o) => { if (((o as Mesh).material as Material | undefined)?.name === 'web_luz_calavera') o.userData.solo = true })
      if (zona === 'carga') ruedas = montarRuedas(parte, (giro) => fusionar(giro, () => false), materialEstela())
      fusionar(parte, (o) => o.name.startsWith('giro_'), ranurasDefensa) // the turning wheels stay their own nodes
      ocluirCabina(parte)
      barrerExterior(parte, zona, reflejos)
      if (zona === 'carga') apagarCabinaEnCarga(parte) // the cab lamps cast no shadow: they would light the load through the roof
      hornearExterior(parte, radiancia, oclusion, TELEFONO) // last: the bake wraps the patches above
      meterTira(parte) // after the bake, which matches vertices by the shipped positions
      reflejarLunas(parte)
      await listo(g.scene)
    }
    // the ground is compiled detached and joins the scene with the truck's cut: its programs are not shared with anything already
    // built. It stays out of the truck, whose sway would sink it under the road
    const piso = new Group()
    suelo = agregarSuelo(piso, TELEFONO)
    await listo(piso)
    for (const g of exterior) camion.add(g.scene.getObjectByName('camion')!)
    fresa?.removeFromParent() // the exterior brings its own
    scene.add(suelo.grupo)
    medida.fases.exterior = performance.now()
  }

  async function cargarCamino() {
    autos.length = flotas.length = cajasFlota.length = cajasRotulo.length = senales.length = titulos.length = 0 // a retry after a failed attach starts clean
    const [coches, portico, arco, atlas] = await Promise.all([
      Promise.all(['basic', 'high', 'short', 'taxi'].map((m) => cargar(`/vivo/coche_${m}.glb`))),
      cargar('/vivo/portico_b.glb'), cargar('/vivo/arco_c.glb'), textura('/vivo/letreros.png'),
    ])
    // ickdrone's signs carry REDES (portico_b) and GIRA (arco_c) as text meshes: take them out, and the stop's own title goes
    // on one label mesh over both title panels (scripts/letreros-atlas.py). The green field of each destination/title board was
    // exported as a 1 x 1 m square: stretch it to its board (3.8 x 2.2 and 3.2 x 1.2 minus the 0.08 m white border).
    for (const [s, txt, verde, w, h] of [[portico, 'st_txt', 'Plane004', 3.64, 2.04], [arco, 'st_txt008', 'Plane007', 3.04, 1.04]] as const) {
      s.scene.getObjectByName(txt)?.removeFromParent()
      const v = s.scene.getObjectByName(verde) as Mesh | undefined
      if (v) {
        const b = new Box3().setFromBufferAttribute(v.geometry.attributes.position as BufferAttribute), c = b.getCenter(new Vector3()), t = b.getSize(new Vector3())
        v.geometry.translate(-c.x, -c.y, -c.z).scale(w / Math.max(t.x, 1e-3), h / Math.max(t.y, 1e-3), 1).translate(c.x, c.y, c.z)
      }
    }
    // signs once per period, one mesh per material and copy, so that each can fade on its own (the far plane and fog cover k -1..2).
    // The GLBs keep their export offsets (portico_b at y 100, arco_c at y 200): subtract them, so the gantry sits at y 120 and the arch at y 24.
    const carteles = new Group()
    let blanco: MeshStandardMaterial | undefined // the signs' own white lettering material, so the label lights like the rest
    portico.scene.traverse((o) => { const m = (o as Mesh).material as MeshStandardMaterial | undefined; if (m?.name === 'u_blanco_refl') blanco = m })
    const mRotulo = (blanco?.clone() ?? new MeshStandardMaterial({ roughness: 0.4 }))
    Object.assign(mRotulo, { map: atlas, transparent: true, depthWrite: false })
    mRotulo.color.set(0xffffff)
    // some lettering is exported at the models' origin and lies flat on the road, far from its sign: it is no sign and never fades
    const calle = new Group()
    for (let k = -1; k < 3; k++) for (const [s, y, y0] of [[portico, 120, 100], [arco, 24, 200]] as const) {
      const copia = new Group()
      const c = s.scene.clone()
      c.position.z = -(y - y0 + k * d.periodo)
      copia.add(c)
      copia.updateMatrixWorld(true)
      const planas: Object3D[] = []
      c.traverse((o) => { if ((o as Mesh).isMesh && new Box3().setFromObject(o).max.y < 0.1) planas.push(o) })
      for (const o of planas) calle.attach(o)
      fusionar(copia, () => false)
      copia.traverse((o) => {
        const m = o as Mesh
        if (m.isMesh) m.material = cielo.fundir(Object.assign((m.material as Material).clone(), { transparent: true }), 0)
      })
      // title label in front of its green panel: portico_b's at z 7.0, 0.09 m before the sign plane; arco_c's at z 6.2, 0.49 m
      const [yl, zl, w] = s === portico ? [y + k * d.periodo - 0.09, 7.0, 3.2] : [y + k * d.periodo - 0.49, 6.2, 3.0]
      const h = w * 170 / 1024 // the atlas row is 1024 x 170 px
      const rotulo = new Mesh(quad([[1.72 - w / 2, yl, zl - h / 2], [1.72 + w / 2, yl, zl - h / 2], [1.72 + w / 2, yl, zl + h / 2], [1.72 - w / 2, yl, zl + h / 2]],
        [[0, 0], [1, 0], [1, FILA], [0, FILA]]), cielo.fundir(mRotulo.clone(), 0))
      rotulo.renderOrder = 1
      rotulo.geometry.computeBoundingBox()
      cajasRotulo.push(rotulo.geometry.boundingBox!)
      titulos.push(rotulo)
      copia.add(rotulo)
      carteles.add(copia)
      senales.push({ g: copia, caja: new Box3().setFromObject(copia), alfa: 1 })
    }
    fusionar(calle, () => false)
    carteles.add(calle)
    atlas.offset.y = 1 - (filaRotulo[letreroVisto] + 1) * FILA
    texRotulo = atlas
    // traffic: one InstancedMesh per car model and merged material; the tint goes in the instance colour
    const tinte = [0x8a1c1c, 0x1d3f7a, 0xd8d8d8, 0x202020, 0x6b6b6b, 0xc9a227]
    const plan = [...[0, 1, 2, 3].map((i) => ({ mismo: true, i })), ...[0, 1, 2, 3, 4].map((i) => ({ mismo: false, i: i + 4 }))]
    const porModelo = coches.map(() => 0)
    for (const p of plan) autos.push({ x: 0, z: 0, v: 0, vQuiere: 0, mismo: p.mismo, modelo: p.i % coches.length, hueco: porModelo[p.i % coches.length]++, color: new Color(p.i % 3 ? tinte[p.i % tinte.length] : 0xffffff) })
    const flota = new Group()
    coches.forEach((g, m) => {
      fusionar(g.scene, () => false)
      g.scene.updateMatrixWorld(true)
      const inv = new Matrix4().copy(g.scene.matrixWorld).invert()
      const ims: InstancedMesh[] = []
      const caja = new Box3()
      g.scene.traverse((o) => {
        const me = o as Mesh
        if (!me.isMesh) return
        const geo = me.geometry.clone().applyMatrix4(new Matrix4().multiplyMatrices(inv, me.matrixWorld))
        geo.computeBoundingBox()
        caja.union(geo.boundingBox!)
        const im = new InstancedMesh(geo, me.material, porModelo[m])
        im.frustumCulled = false // the instances move; the bounds from the first frame would cull them
        const mat = me.material as MeshStandardMaterial
        const tintable = mat.vertexColors || (!mat.emissiveMap && (mat.emissive?.getHex() ?? 0) === 0) // merged body: lamps stay lit through the emissive lookup
        if (tintable) autos.forEach((a) => { if (a.modelo === m) im.setColorAt(a.hueco, a.color) })
        ims.push(im)
      })
      flotas[m] = ims
      cajasFlota[m] = caja
      flota.add(...ims)
    })
    autos.forEach((a, i) => reciclar(a, true, i))
    await listo(carteles); await listo(flota)
    vias.add(carteles)
    scene.add(flota)
    medida.autos = autos.length
    medida.fases.coches = performance.now()

  }

  const azar = (i: number) => (Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1
  let semilla = 1
  function reciclar(a: (typeof autos)[number], primera: boolean, i = semilla++) {
    const r = Math.abs(azar(i))
    if (a.mismo) { // overtakes on the truck's side: starts behind, 3..11 m/s faster than the truck
      a.x = d.carriles.mismo[0]; a.vQuiere = 3 + 8 * r
      a.z = primera ? 40 - 260 * r : 60 + 40 * r
    } else { // oncoming: 25..33 m/s plus the truck's own
      a.x = d.carriles.contrario[Math.floor(r * 2) % d.carriles.contrario.length]; a.vQuiere = -(d.velocidad + 25 + 8 * r)
      a.z = primera ? -400 * r : -380 - 60 * r
    }
    a.v = a.vQuiere
  }
}

// ---- the night bake (blender/vivo_bake.py + scripts/vivo-bake-post.py): one 192 m road period seen from above in Cycles,
// shown unlit and not tone-mapped (the AgX look is in the pixels), repeated along the road. Blender coordinates below.
const HORNO = { periodo: 192, ya: -384, yb: 768, suelo: [-17.6, 11.65], ancho: [-69.904, 49.904], cards: [-1.84375, 29.84375] }

/** A quad from four Blender-space corners and their uvs. */
function quad(c: V3[], uv: number[][]) {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(c.flatMap((p) => b2t(p).toArray())), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv.flat()), 2))
  g.setIndex([0, 1, 2, 0, 2, 3])
  g.computeVertexNormals()
  return g
}

/** Road tile (repeats along y; v = y / 192, the tile's top row is y 192), the terrain beyond it (its edge columns stretch out
 * to 300 m) and the two treeline cards (u = -y / 192, the card's first column is y 192). */
function mundoHorneado([suelo, ancho, , der, izq]: Texture[], fundir: (m: Material) => Material) {
  const { periodo: P, ya, yb } = HORNO
  for (const t of [suelo, ancho, der, izq]) t.wrapS = t.wrapT = RepeatWrapping
  ancho.wrapS = ClampToEdgeWrapping
  const basico = (map: Texture, extra = {}) => new MeshBasicMaterial({ map, toneMapped: false, ...extra })
  const g = new Group()
  const [s0, s1] = HORNO.suelo
  g.add(new Mesh(quad([[s0, ya, 0], [s1, ya, 0], [s1, yb, 0], [s0, yb, 0]], [[0, ya / P], [1, ya / P], [1, yb / P], [0, yb / P]]), basico(suelo)))
  const [a0, a1] = HORNO.ancho, u = (x: number) => (x - a0) / (a1 - a0)
  const lados = [[-300, s0], [s1, 300]].map(([x0, x1]) =>
    quad([[x0, ya, -0.01], [x1, ya, -0.01], [x1, yb, -0.01], [x0, yb, -0.01]], [[u(x0), ya / P], [u(x1), ya / P], [u(x1), yb / P], [u(x0), yb / P]]))
  g.add(new Mesh(mergeGeometries(lados)!, basico(ancho)))
  const [z0, z1] = HORNO.cards
  for (const [x, t] of [[40, der], [-46, izq]] as const) {
    g.add(new Mesh(quad([[x, ya, z0], [x, yb, z0], [x, yb, z1], [x, ya, z1]], [[-ya / P, 0], [-yb / P, 0], [-yb / P, 1], [-ya / P, 1]]),
      fundir(basico(t, { alphaTest: 0.5, side: DoubleSide }))))
  }
  g.traverse((o) => (o.userData.solo = true)) // own materials, nothing to merge
  return g
}

/** The headlights' pool on the road: the truck's two spots baked on a white ground (Standard view, EV -4), added on top of
 * the unlit road. It stays with the truck while the road slides under it. */
function charcoFaros(t: Texture) {
  const m = new MeshBasicMaterial({ map: t, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })
  m.color.setScalar(CHARCO)
  const p = new Mesh(quad([[-8.5, -12, 0.02], [12.5, -12, 0.02], [12.5, 44, 0.02], [-8.5, 44, 0.02]], [[0, 0], [1, 0], [1, 1], [0, 1]]), m)
  p.renderOrder = 1
  return p
}

function reflejoObjetivo(n: string, zona: 'carga' | 'trasera') {
  return zona === 'carga' ? /^k3_(guitarra|maleta)_/.test(n) : /^g63_(aluminio|carbono|carpaint|cromo|plastico|rin_negro)/.test(n)
}

function prepararReflejoExterior(g: Object3D, zona: 'carga' | 'trasera') {
  g.traverse((o) => { if ((o as Mesh).isMesh && reflejoObjetivo(o.name, zona)) o.userData.solo = true })
}

/** A narrow amber streak on the roof cases and rear wheel / bumper, driven by the same passing-pole sweep as the dash. */
function barrerExterior(g: Object3D, zona: 'carga' | 'trasera', u: { uPaso: { value: number }; uFuerza: { value: number } }) {
  g.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh || !reflejoObjetivo(m.name, zona)) return
    const parchear = (material: Material): Material => {
      const base = material as MeshStandardMaterial
      if (!base.isMeshStandardMaterial) return material
      const reflejo = base.clone()
      const anterior = reflejo.onBeforeCompile
      reflejo.onBeforeCompile = (s, renderer) => {
        anterior(s, renderer)
        Object.assign(s.uniforms, u)
        s.vertexShader = s.vertexShader.replace('varying vec3 vCab;', 'varying vec3 vCab;\nvarying vec3 vReflejo;')
          .replace('vCab = (modelMatrix * vec4(transformed, 1.0)).xyz;', 'vCab = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvReflejo = (modelMatrix * vec4(transformed, 1.0)).xyz;')
        const area = zona === 'carga' ? '' : `
  float radio = length(vReflejo.xy - vec2(1.72, 1.22));
  float rin = (1.0 - smoothstep(0.07, 0.15, abs(radio - 0.52))) * smoothstep(1.40, 1.48, vReflejo.z) * (1.0 - smoothstep(1.78, 1.86, vReflejo.z));
  float defensa = smoothstep(0.18, 0.27, vReflejo.y) * (1.0 - smoothstep(0.62, 0.72, vReflejo.y)) * smoothstep(1.78, 1.86, vReflejo.z) * (1.0 - smoothstep(1.98, 2.06, vReflejo.z));`
        const superficie = zona === 'carga' ? '1.0' : 'max(rin, defensa)'
        if (!s.vertexShader.includes('varying vec3 vReflejo;')) {
          s.vertexShader = s.vertexShader.includes('varying vec3 vCab;')
            ? s.vertexShader.replace('varying vec3 vCab;', 'varying vec3 vCab;\nvarying vec3 vReflejo;')
            : s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vReflejo;')
        }
        if (!s.vertexShader.includes('vReflejo =')) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvReflejo = (modelMatrix * vec4(transformed, 1.0)).xyz;')
        if (!s.fragmentShader.includes('uniform float uPaso, uFuerza;')) {
          s.fragmentShader = s.fragmentShader.includes('varying vec3 vCab;')
            ? s.fragmentShader.replace('varying vec3 vCab;', 'varying vec3 vCab;\nvarying vec3 vReflejo;\nuniform float uPaso, uFuerza;')
            : s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vReflejo;\nuniform float uPaso, uFuerza;')
        }
        s.fragmentShader = s.fragmentShader
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  ${area}
  float superficie = ${superficie};
  float franja = 1.0 - smoothstep(0.01, 0.045, abs(vReflejo.x - uPaso));
  totalEmissiveRadiance += vec3(0.22, 0.075, 0.018) * superficie * franja * uFuerza;`)
      }
      reflejo.customProgramCacheKey = () => `barrido-exterior-${zona}`
      return reflejo
    }
    let cambiado = false
    const reemplazar = (material: Material) => {
      const siguiente = parchear(material)
      cambiado ||= siguiente !== material
      return siguiente
    }
    const materiales = Array.isArray(m.material) ? m.material.map(reemplazar) : reemplazar(m.material)
    if (cambiado) {
      m.material = materiales
      m.userData.solo = true
    }
  })
}

/** A strip of amber radiance over the baked dash, in world coordinates. No texture or extra draw call. */
function barridoCabina(g: Object3D) {
  const u = { uPaso: { value: 0 }, uFuerza: { value: 0 } }
  const vistos = new Set<Material>()
  g.traverse((o) => {
    const m = (o as Mesh).material as MeshBasicMaterial | undefined
    if (!(o as Mesh).isMesh || !o.userData.solo || !m || !(m.isMeshBasicMaterial || m.userData.horno) || vistos.has(m)) return
    vistos.add(m)
    // unlit: the strip adds to the colour; a lit baked material (the console's metal and plastic) takes it as glow
    const [punto, destino] = m.userData.horno ? ['#include <emissivemap_fragment>', 'totalEmissiveRadiance'] : ['#include <color_fragment>', 'diffuseColor.rgb']
    const antes = m.onBeforeCompile, clave = m.customProgramCacheKey()
    m.onBeforeCompile = (s, r) => {
      antes.call(m, s, r)
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBarrido;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvBarrido = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBarrido;\nuniform float uPaso, uFuerza;')
        .replace(punto, `${punto}
  float dash = smoothstep(0.82, 0.92, vBarrido.x) * (1.0 - smoothstep(2.52, 2.62, vBarrido.x));
  dash *= smoothstep(1.05, 1.15, vBarrido.y) * (1.0 - smoothstep(1.55, 1.65, vBarrido.y));
  dash *= smoothstep(-1.45, -1.35, vBarrido.z) * (1.0 - smoothstep(-0.65, -0.55, vBarrido.z));
  float franja = 1.0 - smoothstep(0.04, 0.22, abs(vBarrido.x - uPaso));
  ${destino} += vec3(0.28, 0.12, 0.035) * dash * franja * uFuerza;`)
    }
    m.customProgramCacheKey = () => 'barrido-cabina' + clave
  })
  return u
}

const OCLUSION = 0.3, TABLERO = 0.25
// stop 4's cab lamps, front row and rear row (candela). Calibrated live at each member's shot (owner 19:11: the rear row as
// readable as Héctor): L* p75 of the member's silhouette within 110 px of the face, Héctor 35.0 at front 1 cd; the rear row
// gave 33.3 / 32.8 at 3 cd and 36.6 / 35.7 at 4 (Alejandro / Diego). docs/handoffs/2026-11-18-p1-fase2.md
const LAMPARAS: [number, number] = [1.0, 3.5]
// at stop 2 the rear pair burned the back riders' faces white (3.5 cd at 0.3 m, then the bloom): dimmer and 22 cm further forward there
const TRASERA_BANDA = { base: 2.0, delante: 0.22 }
const CHARCO = 2.0 // headlight pool gain: stop 5 road (bottom third) L* 41.4 vs Cycles 43.7; 0.9 gave 34.0, 3.5 gave 48.1

type Programa = { isReady(): boolean | null }

function enlazados(renderer: WebGLRenderer, programas: Programa[]) {
  return new Promise<void>((ok) => {
    // null is a program that has since been deleted: nothing left to wait for
    const mirar = () => (renderer.getContext().isContextLost() || programas.every((p) => p.isReady() !== false) ? ok() : setTimeout(mirar, 10))
    mirar()
  })
}

/** Compiles what `dibujar` would draw, without drawing it, and resolves once the programs have linked: for shaders only a pass
 * knows about (drawn straight away, the page waits for them: 0.4 s on Windows for the reflection filter, more on a cold driver). */
function calentar(renderer: WebGLRenderer, dibujar: () => void) {
  const render = renderer.render
  renderer.render = (o, c) => { renderer.compile(o, c) }
  try { dibujar() } finally { renderer.render = render }
  return enlazados(renderer, (renderer.info.programs ?? []) as unknown as Programa[])
}

/** A radiance map from a sphere around the viewer, through fromScene at size 256 (the size the materials are compiled for). */
async function prefiltrar(renderer: WebGLRenderer, esfera: Mesh) {
  const fondo = new Scene()
  fondo.add(esfera)
  const pmrem = new PMREMGenerator(renderer)
  await calentar(renderer, () => pmrem.fromScene(fondo, 0, 0.1, 100, { size: 256 }).dispose())
  const mapa = pmrem.fromScene(fondo, 0, 0.1, 100, { size: 256 }).texture
  esfera.geometry.dispose()
  ;(esfera.material as MeshBasicMaterial).dispose()
  pmrem.dispose()
  return mapa
}

/** The stand-in until the HDR arrives, and for good if it never does (without a map the truck is nearly black at stop 4): a warm
 * sky over a dark ground, a little under the HDR's mean radiance (0.93 0.75 0.72 overall, 1.66 1.31 1.22 above the horizon). */
function entornoProvisional(renderer: WebGLRenderer) {
  const g = new SphereGeometry(10, 32, 16)
  const pos = g.attributes.position, color = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) color.set(pos.getY(i) > 0 ? [1.1, 0.88, 0.8] : [0.16, 0.15, 0.17], i * 3)
  g.setAttribute('color', new BufferAttribute(color, 3))
  return prefiltrar(renderer, new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: BackSide, toneMapped: false })))
}

/** Shanghai Bund (Poly Haven, CC0), 256x128 box-reduced from the 1k HDR with its peaks kept (the 1k file's lamps reach 21,600, the 256 file's 1,982). It goes on a back-face sphere
 * and through fromScene, not fromEquirectangular: three r181 sizes the cube from the map width / 4, and below 512 px wide the cubeUV target is
 * too narrow for its layout (read in PMREMGenerator.js, not instrumented; measured: the diffuse comes out 0, which is what turned round 1's 256x128
 * black); with the 1k map's peaks the equirect path also lost texels, probably half-float overflow. fromScene at size 256 gave the same radiance from 256, 512 and 1024 px maps. */
async function cargarNoche(renderer: WebGLRenderer, scene: Scene) {
  const hdr = await descargarHdr('/vivo/shanghai-bund-256.hdr')
  hdr.mapping = EquirectangularReflectionMapping
  const mapa = await prefiltrar(renderer, new Mesh(new SphereGeometry(10, 64, 32), new MeshBasicMaterial({ map: hdr, side: BackSide, toneMapped: false })))
  mapa.name = 'noche'
  hdr.dispose()
  scene.environment?.dispose()
  scene.environment = mapa
}

/** Three tries, each with a time limit. Fetched here rather than by the loader, which would hand a retry the request still hanging. */
async function descargarHdr(url: string) {
  for (let intento = 1; ; intento++) {
    const corte = new AbortController()
    const limite = setTimeout(() => corte.abort(), 20000)
    try {
      const r = await fetch(url, { signal: corte.signal })
      if (!r.ok) throw new Error(`${url}: ${r.status}`)
      const blob = URL.createObjectURL(await r.blob())
      try { return await new HDRLoader().loadAsync(blob) } finally { URL.revokeObjectURL(blob) }
    } catch (e) {
      if (intento === 3) throw e
      await esperar(1000 * intento)
    } finally {
      clearTimeout(limite)
    }
  }
}

/** A hand-set ambient occlusion for the cab: every lit material of the meshes under `g` (skinned too: the cast) scales its diffuse
 * colour by uOcl where the fragment's world position is inside the cab box, fading over 0.15 m at the box's faces. The box is
 * world-fixed (the truck's sway is millimetres). vivo.json's cab estimate stops at y 1.0, short of the dash (its screen sits
 * at y 1.11), so the box comes from escena.glb's parts: body x 0.64..2.81 (the door skins stay out), roof liner up to z ~2.15.
 * Emissive parts (screens, lamps) are untouched. */
const CAJA_CABINA = new Box3().setFromPoints([b2t([0.82, -1.7, 0.95]), b2t([2.62, 1.3, 2.25])])
const UNI_CABINA = { uCabMin: { value: CAJA_CABINA.min }, uCabMax: { value: CAJA_CABINA.max }, uOcl: { value: 0.3 } }
function ocluirCabina(g: Object3D) {
  const u = UNI_CABINA
  g.traverse((o) => {
    const m = (o as Mesh).material as Material | undefined
    if (!(o as Mesh).isMesh || !m || Array.isArray(m) || !(m as MeshStandardMaterial).isMeshStandardMaterial || m.userData.horno) return
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCab;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvCab = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCab;\nuniform vec3 uCabMin, uCabMax;\nuniform float uOcl;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 qCab = smoothstep(uCabMin, uCabMin + 0.15, vCab) * (1.0 - smoothstep(uCabMax - 0.15, uCabMax, vCab));
  diffuseColor.rgb *= mix(1.0, uOcl, qCab.x * qCab.y * qCab.z);`)
    }
    m.customProgramCacheKey = () => 'cabina'
    m.userData.cabina = u
  })
}

/** The sky in the rear window, on every pane material under `o`; call once every other patch is on them. */
function reflejarLunas(o: Object3D) {
  const lunas = new Set<Material>()
  o.traverse((m) => { const mat = (m as Mesh).material as Material | undefined; if (mat?.name === 'web_vidrio') lunas.add(mat) })
  lunas.forEach(reflejarEnVidrio)
}

/** Cycles thin glass -> see-through dark sheets (lab/vivo did the same). */
function vidrios(o: Object3D) {
  o.traverse((m) => {
    const mat = (m as Mesh).material as Material & { name: string } | undefined
    if (mat && /vidrio|mica|glass|pet/i.test(mat.name)) {
      Object.assign(mat, { transparent: true, opacity: mat.name === 'web_vidrio' ? 0.9 : 0.15, depthWrite: false })
      if (mat.name === 'web_vidrio') {
        const vidrio = mat as MeshStandardMaterial
        vidrio.vertexColors = false
        vidrio.color.setRGB(0.015, 0.02, 0.025)
      }
    }
  })
}

/** Merges the static meshes under `g` (not past a node where `corta` is true) into as few meshes as it can, in g's local
 * space. Every untextured standard material on one side goes into a single mesh: its colour moves to the vertex colours, its
 * roughness, metalness and emissive to two small per-material lookup textures read through the uv. Textured and transparent
 * meshes merge per material. Skips skinned meshes, meshes without normals and `userData.solo`. Returns the untextured
 * materials whose vertex colour it kept; `negro` picks pieces (boxes in g's space) that stay black. */
function fusionar(g: Object3D, corta: (o: Object3D) => boolean, negro?: (caja: Caja) => boolean) {
  const recuperados = new Set<Material>()
  g.updateMatrixWorld(true)
  const inv = new Matrix4().copy(g.matrixWorld).invert()
  const grupos = new Map<string, { mat: Material; geos: BufferGeometry[] }>()
  const planos = new Map<number, { mat: MeshStandardMaterial; geos: [BufferGeometry, number][] }>() // side -> geometries + lookup row
  const filas: MeshStandardMaterial[] = []
  const quitar: Mesh[] = []
  const rel = new Matrix4()
  const visitar = (o: Object3D) => {
    if (o !== g && corta(o)) return
    const m = o as Mesh
    const mat = m.material as MeshStandardMaterial
    if (m.isMesh && !(m as SkinnedMesh).isSkinnedMesh && !(m as InstancedMesh).isInstancedMesh && !Array.isArray(mat)
      && m.geometry.attributes.normal && !m.userData.solo && !m.morphTargetInfluences) {
      const plano = mat.isMeshStandardMaterial && !mat.transparent && !mat.map && !mat.emissiveMap && !mat.normalMap && !mat.roughnessMap
        && !mat.metalnessMap && !mat.aoMap && !mat.alphaMap && !mat.lightMap && !m.geometry.attributes.color && !mat.flatShading
      const src = m.geometry
      const n = src.attributes.position.count
      const geo = new BufferGeometry()
      geo.setAttribute('position', f32(src.attributes.position))
      geo.setAttribute('normal', f32(src.attributes.normal))
      if (!plano) {
        geo.setAttribute('uv', src.attributes.uv ? f32(src.attributes.uv) : new BufferAttribute(new Float32Array(n * 2), 2))
        // a material that reads vertex colour draws black without the attribute
        if (mat.vertexColors && src.attributes.color) geo.setAttribute('color', f32(src.attributes.color))
      } else {
        const c = new Float32Array(n * 3)
        for (let i = 0; i < n; i++) c.set([mat.color.r, mat.color.g, mat.color.b], i * 3)
        geo.setAttribute('color', new BufferAttribute(c, 3))
      }
      const idx = src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i)
      rel.multiplyMatrices(inv, m.matrixWorld)
      if (rel.determinant() < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]] // mirrored: keep the winding
      geo.setIndex(idx)
      geo.applyMatrix4(rel)
      if (!plano && geo.attributes.color && !mat.map && !/^guitarra_/.test(mat.name)) {
        recuperados.add(mat)
        if (negro) apagarColor(geo, negro)
      }
      if (plano) {
        let p = planos.get(mat.side)
        if (!p) planos.set(mat.side, (p = { mat: new MeshStandardMaterial({ vertexColors: true, side: mat.side, roughness: 1, metalness: 1 }), geos: [] }))
        let f = filas.indexOf(mat)
        if (f < 0) f = filas.push(mat) - 1
        p.geos.push([geo, f])
      } else {
        let e = grupos.get(mat.uuid)
        if (!e) grupos.set(mat.uuid, (e = { mat, geos: [] }))
        e.geos.push(geo)
      }
      quitar.push(m)
    }
    for (const h of o.children) visitar(h)
  }
  visitar(g)
  for (const m of quitar) m.removeFromParent()
  for (const { mat, geos } of grupos.values()) {
    const merged = mergeGeometries(geos)
    if (merged) g.add(new Mesh(merged, mat))
  }
  if (!planos.size) return recuperados
  // lookup rows: G roughness, B metalness (three's roughness/metalness maps); emissive RGB scaled to the brightest
  const N = filas.length
  const em = filas.map((f) => f.emissive.clone().multiplyScalar(f.emissiveIntensity))
  const tope = Math.max(1e-6, ...em.flatMap((c) => [c.r, c.g, c.b]))
  const rm = new Uint8Array(N * 4), ed = new Uint8Array(N * 4)
  filas.forEach((f, i) => {
    rm.set([255, Math.round(f.roughness * 255), Math.round(f.metalness * 255), 255], i * 4)
    ed.set([em[i].r / tope * 255, em[i].g / tope * 255, em[i].b / tope * 255, 255].map(Math.round), i * 4)
  })
  const tabla = (a: Uint8Array) => Object.assign(new DataTexture(a, N, 1), { needsUpdate: true }) // NoColorSpace: linear values
  const tRM = tabla(rm), tE = tope > 1e-5 ? tabla(ed) : null
  for (const { mat, geos } of planos.values()) {
    for (const [geo, f] of geos) {
      const uv = new Float32Array(geo.attributes.position.count * 2)
      for (let i = 0; i < uv.length; i += 2) { uv[i] = (f + 0.5) / N; uv[i + 1] = 0.5 }
      geo.setAttribute('uv', new BufferAttribute(uv, 2))
    }
    Object.assign(mat, { roughnessMap: tRM, metalnessMap: tRM })
    if (tE) Object.assign(mat, { emissiveMap: tE, emissive: new Color(1, 1, 1), emissiveIntensity: tope })
    const merged = mergeGeometries(geos.map(([geo]) => geo))
    if (merged) g.add(new Mesh(merged, mat))
  }
  return recuperados
}

/** The rear bumper's two black slots, in the body's space: the owner wants them black (with their colour they turn white). */
const ranurasDefensa = ({ lo, hi }: Caja) => lo[2] > 1.65 && hi[1] < 0.65

function f32(a: BufferAttribute | InterleavedBufferAttribute) {
  const n = a.count, s = a.itemSize, out = new Float32Array(n * s)
  for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) out[i * s + k] = k === 0 ? a.getX(i) : k === 1 ? a.getY(i) : k === 2 ? a.getZ(i) : a.getW(i)
  return new BufferAttribute(out, s)
}

function respaldo() {
  const html = document.documentElement
  if (reducido || html.classList.contains('sin-webgl')) return
  // the stills add height to every section: stay on the one being read
  const parada = Number(html.dataset.parada ?? 0)
  html.classList.add('sin-webgl')
  if (parada) document.querySelectorAll('main section')[parada]?.scrollIntoView()
}

export type { GLTF, Texture }
