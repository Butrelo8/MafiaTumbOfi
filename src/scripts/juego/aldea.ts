// The village beyond the fence (lib/juegoOrilla's poblado and plantasAldea): every house, board and plant of the whole
// pattern merged into one mesh, in order along the road, of which only the stretch ahead is drawn: one draw call. The models
// carry daylight colour; the night is painted here.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Quaternion, SRGBColorSpace, Vector3, type Object3D } from 'three'
import { mallasTramo } from '../../lib/juegoMallas'
import { altura, ALDEA, EDIFICIOS, equis, plantasAldea, poblado, type Casa } from '../../lib/juegoOrilla'

const SOL = new Vector3(-0.45, 0.75, 0.5).normalize()
export const MODELOS = [...EDIFICIOS.map((e) => e.nombre), 'aviso']
/** A house's paint: how far round the colour wheel its walls and doors are turned. */
const TONOS = [0, 0.07, -0.09, 0.31, 0.53]
/** A house nearer than this when the village arrives waits until it has gone round, so that none appears on screen. */
const DESDE = 240
/** Past this it is only haze against the hills, and this far behind the truck it has left the screen: not drawn. */
const LEJOS = 250, DETRAS = 45
/** The pattern is built in stretches this long, and after its end its first ones again, for the road ahead of the last. */
const TROZO = 48
const COLA = Math.ceil((LEJOS + 2 * TROZO) / TROZO) * TROZO
const modulo = (a: number, n: number) => ((a % n) + n) % n

/** A lit window or lamp of the village: its place (`d` road metres into the pattern) and where its pool falls. */
export interface Luz { d: number; en: [number, number, number]; suelo: [number, number, number] }

/** Built a stretch at a time, handing the page back in between: the road is already going by, and on a phone the whole of it
 * at once stops the game for over a quarter of a second. */
export async function crearAldea(modelos: Partial<Record<string, Object3D>>) {
  const pos: number[] = [], col: number[] = [], sitio: number[] = [], luces: Luz[] = [], inicios: number[] = []
  const M = new Matrix4(), giro = new Quaternion(), ARRIBA = new Vector3(0, 1, 0), uno = new Vector3(1, 1, 1)
  const a = new Vector3(), b = new Vector3(), n = new Vector3(), pintura = new Color(), hsl = { h: 0, s: 0, l: 0 }

  // each model's corners, three a face, worked out once
  const sueltas = new Map(Object.entries(modelos).map(([nombre, raiz]) => {
    let malla: Mesh | undefined
    raiz!.traverse((o) => { if (!malla && (o as Mesh).isMesh) malla = o as Mesh })
    return [nombre, malla!.geometry.index ? malla!.geometry.toNonIndexed() : malla!.geometry]
  }))

  /** One building, `d` metres along the pattern (`casa.d`, or that again past its end). */
  function poner(casa: Casa, d: number) {
    const geo = sueltas.get(casa.modelo)
    if (!geo) return
    // its front (+z) to the road and to the drivers coming up; the board faces the drivers
    const vuelta = casa.modelo === 'aviso' ? casa.giro : -casa.lado * (Math.PI / 2 - 0.45) + casa.giro
    const x = equis(casa.lado, casa.e), y = altura(casa.lado, casa.e, casa.d) - 0.08
    M.compose(a.set(x, y, -d), giro.setFromAxisAngle(ARRIBA, vuelta), uno)
    const p = geo.attributes.position, color = geo.attributes.color, local = EDIFICIOS.find((e) => e.nombre === casa.modelo)?.luz
    const foco = local && new Vector3(...local)
    const tres = [new Vector3(), new Vector3(), new Vector3()], lugar = [new Vector3(), new Vector3(), new Vector3()]
    for (let i = 0; i < p.count; i += 3) {
      for (let k = 0; k < 3; k++) tres[k].copy(lugar[k].fromBufferAttribute(p, i + k)).applyMatrix4(M)
      n.subVectors(tres[2], tres[1]).cross(b.subVectors(tres[0], tres[1])).normalize()
      const luna = 0.13 + 0.26 * Math.max(0, n.dot(SOL))
      for (let k = 0; k < 3; k++) {
        pos.push(tres[k].x, tres[k].y, tres[k].z)
        sitio.push(d)
        // what gives light of its own, and then the night with the window's spill
        if (color.itemSize === 4 && color.getW(i + k) > 0.5) { col.push(1, 0.6, 0.22); continue }
        pintura.setRGB(color.getX(i + k), color.getY(i + k), color.getZ(i + k)).getHSL(hsl, SRGBColorSpace)
        // only the painted parts change: whites, greys and wood keep theirs
        if (casa.tono && hsl.s * (1 - Math.abs(2 * hsl.l - 1)) > 0.2) pintura.setHSL(modulo(hsl.h + TONOS[casa.tono], 1), hsl.s, hsl.l, SRGBColorSpace)
        const cerca = foco ? 0.95 * Math.exp(-((lugar[k].distanceTo(foco) / 1.7) ** 2)) : 0
        // the walls' feet sit in the dark of the ground
        const pie = 0.6 + 0.4 * Math.min(1, lugar[k].y / 1.6)
        col.push(pintura.r * (luna * 0.85 * pie + cerca), pintura.g * (luna * 0.9 * pie + cerca * 0.66), pintura.b * (luna * pie + cerca * 0.36))
      }
    }
    if (foco && d === casa.d) {
      const en = a.copy(foco).setZ(foco.z + 0.2).applyMatrix4(M), suelo = b.set(foco.x, 0.14, foco.z + 1.7).applyMatrix4(M)
      // z from the house's own place
      luces.push({ d, en: [en.x, en.y, en.z + d], suelo: [suelo.x, suelo.y, suelo.z + d] })
    }
  }

  const casas = poblado(), plantas = plantasAldea()
  for (let d0 = 0; d0 < ALDEA + COLA; d0 += TROZO) {
    // a timer, not the next frame: the stills' clock holds the frames
    await new Promise((ok) => setTimeout(ok, 0))
    inicios.push(sitio.length)
    const otra = d0 >= ALDEA ? ALDEA : 0, aqui = (d: number) => d >= d0 - otra && d < d0 - otra + TROZO
    for (const casa of casas) if (aqui(casa.d)) poner(casa, casa.d + otra)
    const { solido } = mallasTramo(0, plantas.filter((o) => aqui(o.z)).map((o) => ({ ...o, z: o.z + otra })), false, false)
    const p = solido.attributes.position, color = solido.attributes.color
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      col.push(color.getX(i), color.getY(i), color.getZ(i))
      sitio.push(-p.getZ(i))
    }
    solido.dispose()
  }
  inicios.push(sitio.length)
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  geo.setAttribute('sitio', new BufferAttribute(new Float32Array(sitio), 1))

  // `base`: the whole patterns already driven; `desde`: the road position before which nothing shows
  const fase = { value: 0 }, base = { value: 0 }, desde = { value: Infinity }
  const mat = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { fase, base, desde })
    shader.vertexShader = 'attribute float sitio;\nuniform float fase, base, desde;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      if (sitio + base < desde || sitio - fase > ${LEJOS.toFixed(1)}) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`)
  }
  mat.customProgramCacheKey = () => 'aldea'
  const malla = new Mesh(geo, mat)
  malla.frustumCulled = false

  /** Places the pattern for `camino` metres gone by, and leaves only the stretches in view to be drawn. */
  function mover(camino: number) {
    const f = modulo(camino - DETRAS, ALDEA) + DETRAS
    malla.position.z = fase.value = f
    base.value = camino - f
    const primero = Math.floor((f - DETRAS) / TROZO), ultimo = Math.min(inicios.length - 1, Math.ceil((f + LEJOS + 5) / TROZO))
    geo.setDrawRange(inicios[primero], inicios[ultimo] - inicios[primero])
  }
  /** Calls `ver` with each light that shows, `ahead` road metres in front. */
  function cadaLuz(camino: number, ver: (l: Luz, ahead: number) => void) {
    for (const l of luces) {
      const ahead = modulo(l.d - camino + 40, ALDEA) - 40
      if (ahead < LEJOS && ahead + camino >= desde.value) ver(l, ahead)
    }
  }
  mover(0)
  return { malla, mover, cadaLuz, llega: (camino: number) => { desde.value = camino + DESDE }, siempre: () => { desde.value = -1e9 } }
}
