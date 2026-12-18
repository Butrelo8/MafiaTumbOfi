// The four-stop rail of the live scene (/escena), as a pure function of the scroll position, in Blender axes
// (x right, y forward, z up, metres; the page converts with b2t). Each stop holds its owner-picked camera (ticket 19 stills);
// between two stops the camera leaves along a straight line to an outgoing pose, cuts to an incoming pose that is already
// near the next stop, and arrives along a second straight line. The two cut sides are inside the truck's dark edges, so the
// camera never crosses the headliner, the cargo or the glass (checked by scripts/comprobar-riel-glb.ts against the GLBs).
import { stills } from '../../docs/wayfinder/escenas/assets/19-stills/cameras.json'

export type V3 = [number, number, number]
export interface Parada { pos: V3; mira: V3; lens: number }
/** What a pose needs on screen before it may be shown: the streamed exterior cut, the road and traffic, the full cast. */
export type Recurso = 'exterior' | 'camino' | 'reparto'

const rec = (k: keyof typeof stills) => ({ pos: stills[k].pos as V3, mira: stills[k].mira as V3, lens: stills[k].lens }) as Parada

/** The four approved cameras: console, roof, windshield (dates) and rear B. */
export const PARADAS: Parada[] = [rec('19-stop1-consola-v'), rec('19-stop2-techo-v'), rec('19-stop3-fechas-v'), rec('19-stop4-trasera-b-v')]

/** Per leg i (stop i -> i + 1): the pose the camera leaves stop i for, and the pose it re-enters from, after the cut. Positions are
 * Astra's swept-clear ones (plan 32); the look-ats were retuned in review so that both sides of every cut face a dark surface (the
 * floor, the body panels): mean frame luma at 1440 / 390 went from .145-.323 to .040-.139 (ticket 32 Resolution). */
export const CORTES: { salida: Parada; entrada: Parada }[] = [
  { salida: { pos: [1.72, -0.82, 1.735], mira: [1.72, -0.565, 0.815], lens: 22 }, entrada: { pos: [1.3, -2.38, 2.72], mira: [1.308, -2.05, 1.652], lens: 30 } },
  { salida: { pos: [1.26, -1.08, 2.72], mira: [0.887, -0.707, 2.093], lens: 30 }, entrada: { pos: [1.72, -0.18, 1.69], mira: [1.72, 0.2, 0.457], lens: 30 } },
  { salida: { pos: [1.72, -1.34, 1.62], mira: [1.72, -0.405, 0.381], lens: 30 }, entrada: { pos: [1.8, -2.38, 1.58], mira: [1.8, -1.63, 1.32], lens: 32 } },
]

/** What each stop needs. The opening cabin and arms come with the first frame. */
const NECESITA: Recurso[][] = [[], ['exterior'], ['exterior', 'camino', 'reparto'], ['exterior', 'camino']]

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const suave = (t: number) => t * t * (3 - 2 * t)
const mezcla = (a: Parada, b: Parada, t: number): Parada => ({ pos: lerp3(a.pos, b.pos, t), mira: lerp3(a.mira, b.mira, t), lens: lerp(a.lens, b.lens, t) })

export interface Vista extends Parada {
  /** The stop the viewer is at, or heading to once the cut is passed: i + (u >= 0.5). */
  actual: number
  /** True while the camera sits exactly on a stop (the first and last quarter of each section). */
  reposo: boolean
  /** The leg (0..2) the position lies in. */
  tramo: number
}

/**
 * Camera for a scroll position p (0..3: the section index plus the fraction scrolled through it). Per section, u = p - i:
 *   0 .. 0.25    stop i, held          0.25 .. 0.5   stop i -> its outgoing pose (eased)
 *   0.5          cut to the incoming pose
 *   0.5 .. 0.75  incoming pose -> stop i + 1 (eased)                    0.75 .. 1   stop i + 1, held
 * Pure: the same p always gives the same view, forwards or backwards.
 */
export function evaluar(p: number): Vista {
  const c = Math.min(3, Math.max(0, p)), i = Math.min(Math.floor(c), 2), u = c - i
  const a = PARADAS[i], b = PARADAS[i + 1], { salida, entrada } = CORTES[i]
  const vista = (v: Parada, actual: number, reposo: boolean): Vista => ({ ...v, actual, reposo, tramo: i })
  if (u <= 0.25) return vista(a, i, true)
  if (u < 0.5) return vista(mezcla(a, salida, suave(4 * u - 1)), i, false)
  if (u < 0.75) return vista(mezcla(entrada, b, suave(4 * u - 2)), i + 1, false)
  return vista(b, i + 1, true)
}

/** Everything that has to be on screen for the view at p: both ends of a leg during the move, the one stop while held. */
export function requisitos(p: number): Recurso[] {
  const v = evaluar(p)
  const paradas = v.reposo ? [v.actual] : [v.tramo, v.tramo + 1]
  return [...new Set(paradas.flatMap((k) => NECESITA[k]))]
}

/** Blender lens (mm, 36 mm horizontal sensor) -> three.js vertical fov (degrees) at aspect w/h. Portrait keeps 0.75 of the
 * horizontal half-angle, as the stills were rendered (cameras.json 'page_fov'). */
export function fovVertical(lens: number, aspecto: number) {
  const medio = Math.atan(18 / lens) * (aspecto < 1 ? 0.75 : 1)
  return (2 * Math.atan(Math.tan(medio) / aspecto) * 180) / Math.PI
}
