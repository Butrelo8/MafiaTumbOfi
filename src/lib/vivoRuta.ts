// Four selected still cameras; two cuts and one swept rear move keep the camera outside the truck.
import { stills } from '../../docs/wayfinder/escenas/assets/19-stills/cameras.json'

export type V3 = [number, number, number]
export interface Parada { pos: V3; mira: V3; lens: number }
/** What a pose needs on screen before it may be shown: the streamed exterior cut, the road and traffic, the full cast. */
export type Recurso = 'exterior' | 'camino' | 'reparto'

const rec = (k: keyof typeof stills) => ({ pos: stills[k].pos as V3, mira: stills[k].mira as V3, lens: stills[k].lens }) as Parada

/** The four selected cameras: interior, front, roof and rear. */
export const PARADAS: Parada[] = [rec('19-r3-inside-b-v'), rec('19-r3-front-b-v'), rec('19-stop2-techo-v'), rec('19-r3-rear-b-v')]
/** Stop 1 on a narrow screen (the width that takes the -v still, escena.astro's <picture>): closer and longer, so the console
 * fills what the wide pose left as a blank armrest. */
export const APERTURA_ANGOSTA: Parada = { pos: [1.75, 0.47, 1.4], mira: [1.67, 1.3, 0.79], lens: 29 }
export const esAngosto = () => matchMedia('(max-width: 600px)').matches
export const parada = (i: number, angosto: boolean): Parada => (i === 0 && angosto ? APERTURA_ANGOSTA : PARADAS[i])
export const CORTES = PARADAS.slice(0, -1).map((salida, i) => ({ salida, entrada: PARADAS[i + 1] }))

/** What each stop needs. The opening cabin and arms come with the first frame. */
const NECESITA: Recurso[][] = [[], ['exterior', 'reparto'], ['exterior'], ['exterior', 'camino']]

export interface Vista extends Parada {
  /** The stop the viewer is at, or heading to once the cut is passed: i + (u >= 0.5). */
  actual: number
  /** True while the camera sits exactly on a stop. */
  reposo: boolean
  /** The leg (0..2) the position lies in. */
  tramo: number
}

export function evaluar(p: number, angosto = false): Vista {
  const c = Math.min(3, Math.max(0, p)), i = Math.min(Math.floor(c), 2), u = c - i
  const a = parada(i, angosto), b = PARADAS[i + 1]
  const vista = (v: Parada, actual: number, reposo: boolean): Vista => ({ ...v, actual, reposo, tramo: i })
  if (i === 2) {
    const t = u * u * (3 - 2 * u)
    const mezclar = (x: V3, y: V3): V3 => x.map((n, k) => n + (y[k] - n) * t) as V3
    return { pos: mezclar(a.pos, b.pos), mira: mezclar(a.mira, b.mira), lens: a.lens + (b.lens - a.lens) * t,
      actual: u < 0.5 ? i : i + 1, reposo: u === 0 || u === 1, tramo: i }
  }
  return u < 0.5 ? vista(a, i, true) : vista(b, i + 1, true)
}

/** Everything that has to be on screen for the view at p. */
export function requisitos(p: number): Recurso[] {
  const c = Math.min(3, Math.max(0, p)), v = evaluar(c)
  if (c > 2 && c < 3) return [...new Set([...NECESITA[2], ...NECESITA[3]])]
  const paradas = v.reposo ? [v.actual] : [v.tramo, v.tramo + 1]
  return [...new Set(paradas.flatMap((k) => NECESITA[k]))]
}

/** Required views first, then the next cut and finally the remaining background resources. */
export function prioridadRecursos(p: number): Recurso[] {
  const siguiente = Math.min(3, Math.floor(p) + 1)
  return [...new Set([...requisitos(p), ...requisitos(siguiente), 'exterior', 'camino', 'reparto'] as Recurso[])]
}

export function solicitudes(p: number, estado: Record<Recurso, 'no' | 'curso' | 'listo' | 'fallo'>): Recurso[] {
  const urgentes = requisitos(p).filter((r) => estado[r] === 'no')
  if (urgentes.length || Object.values(estado).includes('curso')) return urgentes
  const siguiente = prioridadRecursos(p).find((r) => estado[r] === 'no')
  return siguiente ? [siguiente] : []
}

/** The full cast is visible until it has been drawn once, while moving, and at every stop except the parked roof view. */
export const repartoVisible = (actual: number, reposo: boolean, dibujado = true) => !dibujado || actual !== 2 || !reposo

/** Hides the parked cast while retaining meshes that reach past the roof line. */
export function aplicarVisibilidadReparto<T extends { visible: boolean }>(mallas: readonly T[], visible: boolean, conservar: readonly T[] = []) {
  for (const malla of mallas) malla.visible = visible || conservar.includes(malla)
}

/** Blender lens (mm, 36 mm horizontal sensor) -> three.js vertical fov (degrees) at aspect w/h. Portrait keeps 0.75 of the
 * horizontal half-angle, as the stills were rendered (cameras.json 'page_fov'). */
export function fovVertical(lens: number, aspecto: number) {
  const medio = Math.atan(18 / lens) * (aspecto < 1 ? 0.75 : 1)
  return (2 * Math.atan(Math.tan(medio) / aspecto) * 180) / Math.PI
}

export interface Bounds2D { left: number; top: number; right: number; bottom: number }

/** Moves the opening card below overlapping DOM panels, or just below the viewport top when the card starts off-screen. */
export function desplazamientoVerticalPantalla(tarjeta: Bounds2D, paneles: Bounds2D[]) {
  let destino = 24
  for (const panel of paneles) {
    const cruzaX = panel.left < tarjeta.right && panel.right > tarjeta.left
    const cruzaY = panel.top < tarjeta.bottom && panel.bottom > tarjeta.top
    if (cruzaX && cruzaY) destino = Math.max(destino, panel.bottom + 16)
  }
  return Math.max(0, destino - tarjeta.top)
}
