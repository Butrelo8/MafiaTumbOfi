// Ticket 44: at stop 2 the band reads as slate figures through the windshield. Two parts, both swapped by one flag from the frame loop.
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, FrontSide, Mesh, MeshMatcapMaterial, SRGBColorSpace, Vector3, type Material, type MeshStandardMaterial, type Object3D } from 'three'

const DELANTE = '#414b56', ATRAS = '#252c35' // dark slate silhouettes, front row and rear row
const OPACIDAD = 0.84 // one face at 0.84; the double-sided pair at 0.9 left 1 % of the background (assets/40-mejoras-astra-r2.md, 2A)

function recortar(src: BufferGeometry, tris: number[]) {
  const idx = src.index!.array, nuevo = new Map<number, number>(), viejo: number[] = [], ind: number[] = []
  for (const t of tris) for (let k = 0; k < 3; k++) {
    const v = idx[t * 3 + k]
    let n = nuevo.get(v)
    if (n === undefined) { n = viejo.length; nuevo.set(v, n); viejo.push(v) }
    ind.push(n)
  }
  const g = new BufferGeometry()
  for (const [nombre, a] of Object.entries(src.attributes)) {
    const s = a.itemSize, arr = new (a.array.constructor as new (n: number) => typeof a.array)(viejo.length * s)
    viejo.forEach((v, i) => { for (let k = 0; k < s; k++) arr[i * s + k] = a.array[v * s + k] })
    g.setAttribute(nombre, new BufferAttribute(arr, s, a.normalized))
  }
  return g.setIndex(ind)
}

/** Takes the windshield (the cab glass faces that look fore or aft) out of the cab's `web_vidrio` before the static merge, as two
 * meshes: the original double-sided pair, and its outer face alone. Returns the switch: true shows the single face, false the original.
 * Side glass and the rest of the glass stay in the merge. Both variants exist from the start, so the first compile covers them. */
export function aislarParabrisas(camion: Object3D, raiz: Object3D) {
  camion.updateMatrixWorld(true)
  const aCamion = camion.matrixWorld.clone().invert()
  const piezas: { doble: Mesh; simple: Mesh }[] = []
  const vidrios: Mesh[] = []
  raiz.traverse((o) => { if ((o as Mesh).isMesh && ((o as Mesh).material as Material).name === 'web_vidrio' && (o as Mesh).geometry.index) vidrios.push(o as Mesh) })
  raiz.traverse((o) => { if (/bebida/.test(o.name)) o.traverse((m) => (m.userData.solo = true)) }) // ticket 44: the drink stays its own meshes, to swap at stop 2
  for (const m of vidrios) {
    const pos = m.geometry.attributes.position, idx = m.geometry.index!.array
    const rel = m.matrixWorld.clone().premultiply(aCamion)
    const a = new Vector3(), b = new Vector3(), c = new Vector3()
    const frente: number[] = [], todas: number[] = [], resto: number[] = []
    for (let t = 0; t < idx.length / 3; t++) {
      a.fromBufferAttribute(pos, idx[t * 3]).applyMatrix4(rel); b.fromBufferAttribute(pos, idx[t * 3 + 1]).applyMatrix4(rel); c.fromBufferAttribute(pos, idx[t * 3 + 2]).applyMatrix4(rel)
      const nz = b.sub(a).cross(c.sub(a)).normalize().z // front is -z in the truck's frame
      if (Math.abs(nz) <= 0.4) resto.push(t)
      else { todas.push(t); if (nz < 0) frente.push(t) }
    }
    if (!frente.length) continue
    const mat = m.material as MeshStandardMaterial
    const una = mat.clone()
    Object.assign(una, { side: FrontSide, opacity: OPACIDAD })
    const doble = new Mesh(recortar(m.geometry, todas), mat), simple = new Mesh(recortar(m.geometry, frente), una)
    for (const p of [doble, simple]) {
      p.name = 'parabrisas'
      p.position.copy(m.position); p.quaternion.copy(m.quaternion); p.scale.copy(m.scale)
      p.userData.solo = true // the merge would fold it back into the side glass
      m.parent!.add(p)
    }
    simple.visible = false
    if (resto.length) m.geometry = recortar(m.geometry, resto)
    else m.removeFromParent()
    piezas.push({ doble, simple })
  }
  return (exterior: boolean) => { for (const p of piezas) { p.doble.visible = !exterior; p.simple.visible = exterior } }
}

/** A matcap that darkens toward the rim: an unlit slate with a soft edge, so overlapping riders still part. */
function bordeSuave() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#e6e6e6'); g.addColorStop(1, '#8c8c8c')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/** The cast at stop 2 as slate figures: every rider's skinned mesh and the drink in hand swap to an unlit matcap (front row lighter,
 * rear row darker, the drink in the rear tone), the cap decals hide. `poner(false)` puts every original back. The originals are
 * kept as they were, so the swap costs no upload; `calentar` compiles the silhouette programs once, before the cast is attached. */
export function crearSiluetas(camion: Object3D, grupo: Object3D) {
  camion.updateMatrixWorld(true)
  const aCamion = camion.matrixWorld.clone().invert()
  const matcap = bordeSuave()
  const tono = (hex: string) => new MeshMatcapMaterial({ matcap, color: new Color(hex), transparent: false })
  const delante = tono(DELANTE), atras = tono(ATRAS)
  const piezas: { m: Mesh; original: Material; silueta: Material | null }[] = []
  grupo.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh || Array.isArray(m.material)) return
    const rig = /^([a-z]+_v5)/.exec(m.name)?.[1]
    if (rig) {
      const raiz = grupo.getObjectByName(`${rig}_rig`)
      const z = raiz ? raiz.getWorldPosition(new Vector3()).applyMatrix4(aCamion).z : 0
      piezas.push({ m, original: m.material, silueta: m.material.transparent ? null : z < -0.3 ? delante : atras }) // a transparent mesh is a cap decal
    }
  })
  const botella = new Set<Mesh>() // the drink is a node `k5_bebida_mano` of plain meshes in the cab, kept out of the static merge by aislarParabrisas
  camion.traverse((o) => { if (/bebida/.test(o.name)) o.traverse((m) => { if ((m as Mesh).isMesh) botella.add(m as Mesh) }) })
  for (const m of botella) piezas.push({ m, original: m.material as Material, silueta: atras })
  const poner = (activa: boolean) => {
    for (const p of piezas) {
      p.m.material = activa && p.silueta ? p.silueta : p.original
      p.m.visible = !(activa && !p.silueta)
    }
  }
  /** Compiles the silhouette programs before the cast is attached: the riders swap while detached, the drink (already on screen) by a detached twin. */
  const calentar = async (listo: (o: Object3D) => Promise<unknown>) => {
    const jinetes = piezas.filter((p) => !botella.has(p.m) && p.silueta)
    for (const p of jinetes) p.m.material = p.silueta!
    const [una] = botella
    await Promise.all([...jinetes.map((p) => listo(p.m)), ...(una ? [listo(new Mesh(una.geometry, atras))] : [])])
    for (const p of jinetes) p.m.material = p.original
  }
  return { poner, calentar }
}
