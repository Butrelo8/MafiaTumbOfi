// The four turning wheels. The streamed cut ships the two front ones (`rueda2`, `rueda3`); the rear pair are copies of them.
// Truck-local glTF coordinates: a wheel node's origin is its axle, which runs along x; forward is -z.
import { CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry, SRGBColorSpace, type Material, type Object3D } from 'three'
import { RADIO_NEUMATICO, RUEDAS_TRASERAS } from './vivoSuelo'

/** The round parts. The rest of a wheel node (caliper and carrier, off the axle) stays still. */
const GIRAN = /^web_(goma|rin_negro|rin_plata|cromo|disco)$/

/** A rolling wheel's angle about +x after `distancia` metres forward (-z): the top of the tyre goes forward. */
export const anguloRueda = (distancia: number) => -(distancia / RADIO_NEUMATICO) % (2 * Math.PI)

export interface Ruedas { giros: Object3D[]; estelas: Object3D[] }

/** Builds the four wheels under `camion` from the two front nodes, before the part's static merge: each wheel's round parts
 * move under its own `giro_*` node (merged on their own by `unir`), the still parts stay for the static merge, and the rear
 * pair copies both. `estela` is the streak drawn over a moving rim (null in tests, which have no canvas). */
export function montarRuedas(camion: Object3D, unir: (giro: Object3D) => void, estela: Material | null): Ruedas {
  const ruedas: Ruedas = { giros: [], estelas: [] }
  for (const [i, nombre] of ['rueda2', 'rueda3'].entries()) {
    const delantera = camion.getObjectByName(nombre)
    if (!delantera) { console.warn('[vivo] missing wheel', nombre); continue }
    const giro = new Group()
    giro.name = `giro_${nombre}`
    for (const m of [...delantera.children]) if (GIRAN.test(((m as Mesh).material as Material | undefined)?.name ?? '')) giro.add(m)
    const fijas = delantera.clone() // only the still parts are left in it
    unir(giro)
    delantera.add(giro)

    const trasera = RUEDAS_TRASERAS[i]
    fijas.name = trasera.nombre
    fijas.position.set(...trasera.posicion)
    const giroAtras = giro.clone() // shares geometry and materials
    giroAtras.name = `giro_${trasera.nombre}`
    fijas.add(giroAtras)
    camion.add(fijas)

    for (const g of [giro, giroAtras]) {
      ruedas.giros.push(g)
      if (!estela) continue
      const lado = i ? -1 : 1 // the outer face: +x on the rueda2 side
      const aro = new Mesh(new RingGeometry(0.07, 0.3, 40), estela)
      aro.name = 'estela'
      aro.rotation.y = lado * Math.PI / 2
      aro.scale.x = lado // mirrored on the far side, so the tails trail on both
      aro.position.x = lado * 0.139
      aro.userData.solo = true
      aro.visible = false
      g.add(aro)
      ruedas.estelas.push(aro)
    }
  }
  return ruedas
}

/** Turns every wheel to where the road is. The streaks show only while it moves. */
export function girarRuedas({ giros, estelas }: Ruedas, distancia: number, enMarcha: boolean) {
  const a = anguloRueda(distancia)
  for (const g of giros) g.rotation.x = a
  for (const e of estelas) e.visible = enMarcha
}

/** Motion blur for a seven-spoke rim: at road speed a wheel turns ~46 degrees per 60 Hz frame against a 51 degree spoke
 * pitch, so sharp spokes seem to creep backwards. A faint veil with three uneven arcs covers them; with no repeat inside one
 * turn, the arcs can only be read going forward. */
export function materialEstela() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')!
  x.fillStyle = 'rgba(16, 16, 18, 0.4)'
  x.fillRect(0, 0, 256, 256)
  for (const [radio, ancho, desde, largo, fuerza] of [[106, 30, 0, 2.4, 0.2], [74, 24, 2.5, 1.9, 0.15], [46, 14, 4.4, 1.5, 0.1]]) {
    for (let k = 0; k < 40; k++) { // bright at the leading end, the tail fades
      const desvanece = Math.sin(Math.PI * Math.pow((k + 0.5) / 40, 1.6))
      for (const [parte, peso] of [[1, 0.45], [0.55, 0.55]]) { // a wider faint stroke under a narrower one: soft edges
        x.lineWidth = ancho * parte
        x.strokeStyle = `rgba(175, 168, 155, ${fuerza * desvanece * peso * 2})`
        x.beginPath()
        x.arc(128, 128, radio, desde + largo * k / 40, desde + largo * (k + 1) / 40)
        x.stroke()
      }
    }
  }
  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  return new MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true, name: 'estela' })
}
