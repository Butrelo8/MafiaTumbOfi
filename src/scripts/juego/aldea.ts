// The village beyond the fence (lib/juegoOrilla's poblado and plantasAldea): every house, board and plant of the whole
// pattern merged into one mesh, in order along the road, of which only the stretch ahead is drawn: one draw call. The models
// carry daylight colour; the night is painted here.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Quaternion, SRGBColorSpace, Vector3, type Material, type Object3D } from 'three'
import { mallasTramo } from '../../lib/juegoMallas'
import { altura, ALDEA, EDIFICIOS, equis, plantasAldea, poblado, type Casa } from '../../lib/juegoOrilla'

const SOL = new Vector3(-0.45, 0.75, 0.5).normalize()
export const MODELOS = EDIFICIOS.map((e) => e.nombre)
/** A house's paint: how far round the colour wheel its walls and doors are turned. */
const TONOS = [0, 0.07, -0.09, 0.31, 0.53]
/** The village comes up over this many metres of road once it arrives, so that none of it pops into view. */
const APARECE = 40
/** Past this it is only haze against the hills, and this far behind the truck it has left the screen: not drawn. */
const LEJOS = 250, DETRAS = 45
/** The pattern is built in stretches this long, and after its end its first ones again, for the road ahead of the last. */
const TROZO = 48
const COLA = Math.ceil((LEJOS + 2 * TROZO) / TROZO) * TROZO
const modulo = (a: number, n: number) => ((a % n) + n) % n

/** How much of what arrives at road position `llegada` shows at `camino`, 0 to 1. */
export const venido = (camino: number, llegada: number) => Math.min(1, Math.max(0, (camino - llegada) / APARECE))
/** `mat` fills in dot by dot as `aparece` goes from 0 to 1: no sorting, and nothing jumps into view. */
export function fundir(mat: Material, aparece: { value: number }) {
  const antes = mat.onBeforeCompile, clave = mat.customProgramCacheKey.call(mat)
  mat.onBeforeCompile = (shader, r) => {
    antes.call(mat, shader, r)
    Object.assign(shader.uniforms, { aparece })
    shader.fragmentShader = 'uniform float aparece;\n' + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= aparece) discard;`)
  }
  mat.customProgramCacheKey = () => clave + '-fundido'
}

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
    const x = equis(casa.lado, casa.e), y = altura(casa.lado, casa.e, casa.d) - 0.08
    M.compose(a.set(x, y, -d), giro.setFromAxisAngle(ARRIBA, casa.vuelta), uno.setScalar(casa.escala ?? 1))
    const p = geo.attributes.position, color = geo.attributes.color, { luz: local, pinta = 0 } = EDIFICIOS.find((e) => e.nombre === casa.modelo)!
    const foco = local && new Vector3(...local)
    const tres = [new Vector3(), new Vector3(), new Vector3()], lugar = [new Vector3(), new Vector3(), new Vector3()]
    for (let i = 0; i < p.count; i += 3) {
      for (let k = 0; k < 3; k++) tres[k].copy(lugar[k].fromBufferAttribute(p, i + k)).applyMatrix4(M)
      n.subVectors(tres[2], tres[1]).cross(b.subVectors(tres[0], tres[1])).normalize()
      const luna = 0.13 + 0.26 * Math.max(0, n.dot(SOL))
      // a little warmth on whatever fronts the road, so that it reads on a small screen
      const cara = b.subVectors(lugar[2], lugar[1]).cross(a.subVectors(lugar[0], lugar[1])).normalize()
      const frente = (cara.z > 0.5 ? 1 : 0.4) * ((casa.escala ?? 1) > 1 ? 0.22 : 0.08)
      for (let k = 0; k < 3; k++) {
        pos.push(tres[k].x, tres[k].y, tres[k].z)
        sitio.push(d)
        // what gives light of its own, and then the night with the window's spill
        if (color.itemSize === 4 && color.getW(i + k) > 0.5) { col.push(1, 0.6, 0.22); continue }
        pintura.setRGB(color.getX(i + k), color.getY(i + k), color.getZ(i + k)).getHSL(hsl, SRGBColorSpace)
        // only the painted parts change: whites, greys and wood keep theirs
        if (casa.tono && lugar[k].y < pinta && hsl.s * (1 - Math.abs(2 * hsl.l - 1)) > 0.2) pintura.setHSL(modulo(hsl.h + TONOS[casa.tono], 1), hsl.s, hsl.l, SRGBColorSpace)
        const cerca = foco ? 0.95 * Math.exp(-((lugar[k].distanceTo(foco) / 1.7) ** 2)) : 0
        // the walls' feet sit in the dark of the ground
        const pie = 0.6 + 0.4 * Math.min(1, lugar[k].y / 1.6)
        col.push(pintura.r * (luna * 0.85 * pie + cerca + frente), pintura.g * (luna * 0.9 * pie + cerca * 0.66 + frente * 0.8), pintura.b * (luna * pie + cerca * 0.36 + frente * 0.55))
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

  const fase = { value: 0 }, aparece = { value: 0 }
  const mat = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { fase })
    shader.vertexShader = 'attribute float sitio;\nuniform float fase;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      if (sitio - fase > ${LEJOS.toFixed(1)}) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`)
  }
  mat.customProgramCacheKey = () => 'aldea'
  fundir(mat, aparece)
  const malla = new Mesh(geo, mat)
  malla.frustumCulled = false

  /** The road position where it arrived. */
  let llegada = Infinity
  /** Places the pattern for `camino` metres gone by, and leaves only the stretches in view to be drawn. */
  function mover(camino: number, salto = 0) {
    aparece.value = venido(camino, llegada)
    // `salto`: each new game starts that much further into the pattern
    const f = modulo(camino + salto - DETRAS, ALDEA) + DETRAS
    malla.position.z = fase.value = f
    const primero = Math.floor((f - DETRAS) / TROZO), ultimo = Math.min(inicios.length - 1, Math.ceil((f + LEJOS + 5) / TROZO))
    geo.setDrawRange(inicios[primero], inicios[ultimo] - inicios[primero])
  }
  /** Calls `ver` with each light that shows, `ahead` road metres in front and `ya` how far it has come up. */
  function cadaLuz(camino: number, salto: number, ver: (l: Luz, ahead: number, ya: number) => void) {
    if (aparece.value === 0) return
    for (const l of luces) {
      const ahead = modulo(l.d - camino - salto + 40, ALDEA) - 40
      if (ahead < LEJOS) ver(l, ahead, aparece.value)
    }
  }
  mover(0)
  return { malla, mover, cadaLuz, llega: (camino: number) => { llegada = camino }, siempre: () => { llegada = -1e9 } }
}
