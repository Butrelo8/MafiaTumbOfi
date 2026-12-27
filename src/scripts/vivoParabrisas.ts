// Stop 2 looks into the cab from outside (ticket 44, owner 2026-12-22): clear glass with a soft reflection, the band lit
// behind it, and the name strip fitted to the windshield. The glass swaps by one flag from the frame loop, so every other
// stop keeps the cab's own glass; the riders' light follows the stop.
import { BufferAttribute, BufferGeometry, Color, FrontSide, Matrix4, Mesh, MeshBasicMaterial, ShaderMaterial, Vector3, type Material, type MeshStandardMaterial, type Object3D, type SkinnedMesh } from 'three'
import { asentarLetras, caraParabrisas, franjaEnParabrisas, type Punto, type Tri } from '../lib/vivoFranja'

/** How much brighter the riders are at stop 2: a phone draws them unlit from the bake, a desktop with the cab's lamps. */
// [front row, rear row]: the rear row already has the stronger cab lamps (in the bake too)
const LUZ_REPARTO = { telefono: [1.3, 1], escritorio: [1.8, 1.2] }
/** Stop 2 on a desktop (owner 2026-12-27): the cab lamps at `lampara` of their strength, and a flat fill in the riders' own
 * texture makes up the light, so their skin keeps its colour. A phone has no live lamps: its bake already does. */
export const LUZ_BANDA = { lampara: 0.6, relleno: 0.16 }

/** Stop 4 sees the riders from behind through the rear window: the least light that shows their heads there (the cab lamps
 * sit in front of the faces and stay off). A colour gain on a phone, the fill on a desktop. */
const LUZ_COLA = { telefono: 2, relleno: 0.3 }

/** Readies the fill, off. Call before the riders' first compile: after it only the emissive colour changes. */
export function prepararRelleno(grupo: Object3D) {
  grupo.traverse((o) => {
    const m = o as SkinnedMesh, mat = m.material as MeshStandardMaterial
    if (!m.isSkinnedMesh || !/_v5/.test(m.name) || !mat.map) return
    mat.emissive.setScalar(0)
    mat.emissiveMap = mat.map
    mat.userData.relleno = true
  })
}

/** A thin pane: a faint tint, more sky toward grazing angles, and two slanted bands of reflection that read as glass. */
function cristal(tinte: string, base: number, borde: number, brillo: number) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: FrontSide,
    uniforms: { tinte: { value: new Color(tinte) }, cielo: { value: new Color('#b9c4d6') }, base: { value: base }, borde: { value: borde }, brillo: { value: brillo } },
    vertexShader: `varying vec3 vN, vV, vW;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalMatrix * normal; vV = -mv.xyz; vW = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 tinte, cielo; uniform float base, borde, brillo;
      varying vec3 vN, vV, vW;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
        float s = vW.x * 0.75 + vW.y * 1.1 + vW.z * 0.35;
        float banda = smoothstep(0.10, 0.0, abs(fract(s * 0.9) - 0.30)) + 0.5 * smoothstep(0.035, 0.0, abs(fract(s * 0.9) - 0.52));
        float luz = borde * f + brillo * banda * smoothstep(1.2, 1.9, vW.y);
        float a = clamp(base + luz, 0.0, 1.0);
        gl_FragColor = vec4(mix(tinte, cielo, luz / max(a, 1e-4)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

const esVidrio = (o: Object3D) => (o as Mesh).isMesh && ((o as Mesh).material as Material).name === 'web_vidrio' && !!(o as Mesh).geometry.index

/** `m`'s vertices in the truck's frame. */
function enCamion(camion: Object3D, m: Mesh) {
  camion.updateMatrixWorld(true)
  const rel = camion.matrixWorld.clone().invert().multiply(m.matrixWorld)
  const pos = m.geometry.attributes.position, v = new Vector3()
  return Array.from({ length: pos.count }, (_, i) => v.fromBufferAttribute(pos, i).applyMatrix4(rel).toArray() as Punto)
}

function triangulos(camion: Object3D, m: Mesh): Tri[] {
  const p = enCamion(camion, m), idx = m.geometry.index!.array
  return Array.from({ length: idx.length / 3 }, (_, t) => [p[idx[t * 3]], p[idx[t * 3 + 1]], p[idx[t * 3 + 2]]] as Tri)
}

/** Refits the name strip and its lettering to the windshield, before the static merge. */
export function asentarFranja(camion: Object3D, raiz: Object3D) {
  const mallas: Mesh[] = []
  raiz.traverse((o) => { if ((o as Mesh).isMesh) mallas.push(o as Mesh) })
  const vidrio = mallas.filter(esVidrio).flatMap((m) => triangulos(camion, m))
  const cara = caraParabrisas(vidrio).map((i) => vidrio[i])
  const de = (nombre: string) => mallas.find((m) => (m.material as Material).name === nombre)
  const plano = de('pp_franja'), letras = de('pp_franja_letra')
  if (!cara.length || !plano || !letras) return console.warn('[vivo] name strip: missing glass or strip')
  const aLocal = (m: Mesh) => new Matrix4().copy(m.matrixWorld).invert().multiply(camion.matrixWorld)
  const tira = franjaEnParabrisas(cara)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(tira.pos, 3))
  g.setIndex(tira.idx)
  g.applyMatrix4(aLocal(plano))
  g.computeVertexNormals()
  g.setAttribute('uv', new BufferAttribute(new Float32Array(tira.pos.length / 3 * 2), 2))
  plano.geometry = g
  plano.material = new MeshBasicMaterial({ name: 'pp_franja', color: 0x0a0a0d }) // the same black on every lighting tier
  const puntos = asentarLetras(cara, Float32Array.from(enCamion(camion, letras).flat()), tira.medio)
  const l = letras.geometry.clone() // the GLB's attribute may be quantised or interleaved: write a fresh one
  l.setAttribute('position', new BufferAttribute(puntos, 3))
  l.applyMatrix4(aLocal(letras))
  letras.geometry = l
}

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

/** The clear twins of every `web_vidrio` pane: a light windshield and somewhat darker other glass. `agregar(parte)` makes the
 * twins of a part before its static merge (the originals merge as usual); `poner(true)` shows the twins and hides the originals.
 * The twins exist from the start, so the page's first compile covers their programs. */
export function crearVidrios(camion: Object3D) {
  const delante = cristal('#1b2430', 0.07, 0.55, 0.09), lados = cristal('#10161f', 0.56, 0.14, 0.06)
  const originales = new Set<Material>(), gemelos: Mesh[] = []
  let claro = false
  const poner = (activa: boolean) => {
    claro = activa
    for (const m of originales) m.visible = !activa
    for (const g of gemelos) g.visible = activa
  }
  const agregar = (parte: Object3D) => {
    const mallas: Mesh[] = []
    parte.traverse((o) => { if (esVidrio(o)) mallas.push(o as Mesh) })
    for (const m of mallas) {
      originales.add(m.material as Material)
      const frente = new Set(caraParabrisas(triangulos(camion, m)))
      const resto = Array.from({ length: m.geometry.index!.count / 3 }, (_, t) => t).filter((t) => !frente.has(t))
      for (const [tris, mat] of [[[...frente], delante], [resto, lados]] as const) {
        if (!tris.length) continue
        const g = new Mesh(recortar(m.geometry, tris), mat)
        g.name = 'cristal'
        g.position.copy(m.position); g.quaternion.copy(m.quaternion); g.scale.copy(m.scale)
        g.userData.solo = true // the merge would fold it into one mesh with the original material
        g.renderOrder = 2 // after the riders' transparent decals
        m.parent!.add(g)
        gemelos.push(g)
      }
    }
    poner(claro)
  }
  return { agregar, poner }
}

/** The riders' light per stop (`parada` 0..3): brighter from outside at stop 2 and through the rear window at stop 4; every
 * material of the cast under `grupo` scales its colour, and gets it back after. */
export function iluminarReparto(camion: Object3D, grupo: Object3D, telefono: boolean) {
  camion.updateMatrixWorld(true)
  const [delante, atras] = telefono ? LUZ_REPARTO.telefono : LUZ_REPARTO.escritorio
  const materiales = new Map<MeshBasicMaterial, { color: Color; k: number }>()
  grupo.traverse((o) => {
    const m = o as Mesh, rig = /^[a-z]+_v5/.exec(m.name)?.[0]
    if (!m.isMesh || Array.isArray(m.material) || !rig) return
    const raiz = grupo.getObjectByName(`${rig}_rig`)
    const z = raiz ? camion.worldToLocal(raiz.getWorldPosition(new Vector3())).z : 0
    const mat = m.material as MeshBasicMaterial
    materiales.set(mat, { color: mat.color.clone(), k: z < -0.3 ? delante : atras })
  })
  return (parada: number) => {
    const banda = parada === 1, cola = parada === 3
    for (const [m, { color, k }] of materiales) {
      m.color.copy(color).multiplyScalar(banda ? k : cola && telefono ? LUZ_COLA.telefono : 1)
      if (m.userData.relleno) (m as unknown as MeshStandardMaterial).emissive.setScalar(banda ? LUZ_BANDA.relleno : cola ? LUZ_COLA.relleno : 0)
    }
  }
}
