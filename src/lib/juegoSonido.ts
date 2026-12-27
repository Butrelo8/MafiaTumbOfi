// The sound's arithmetic, with no Web Audio, so it can be tested: the rules are those written in public/juego/sonido/sounds.json.
import { ANCHO_CARRIL, CAMBIO, CENTRO, xCarril, type Carril } from './juegoPatrones'

export interface Ficha {
  engine: { loops: { file: string; speed_m_s: number; loopStart: number; loopEnd: number; gain: number }[]; pitch_points: [number, number][] }
  gains: Record<'coin' | 'bonus' | 'lane' | 'crash' | 'score' | 'pass', number>
  coin: { rates: number[] }
  bonus: { strawberry: number; alien: number }
  pass: { peak_s: number }
  master: { gain: number }
}

/** The engine's pitch at `v` m/s: linear between the points, flat past the ends. */
export function tono(puntos: [number, number][], v: number) {
  const j = puntos.findIndex(([w]) => v <= w)
  if (j === 0) return puntos[0][1]
  if (j < 0) return puntos[puntos.length - 1][1]
  const [a, pa] = puntos[j - 1], [b, pb] = puntos[j]
  return pa + ((pb - pa) * (v - a)) / (b - a)
}

/** Each loop's share at `v`: an equal-power crossfade between the two around it. */
export function mezcla(velocidades: number[], v: number) {
  const n = velocidades.length, j = velocidades.findIndex((w) => v <= w)
  const partes = new Array<number>(n).fill(0)
  if (j === 0) partes[0] = 1
  else if (j < 0) partes[n - 1] = 1
  else {
    const t = (v - velocidades[j - 1]) / (velocidades[j] - velocidades[j - 1])
    partes[j - 1] = Math.cos((t * Math.PI) / 2)
    partes[j] = Math.sin((t * Math.PI) / 2)
  }
  return partes
}

/** Seconds until a lane change's sound: at once, unless the truck is still on its way the same way to `antes`, and then when it gets there. */
export function esperaCarril(x: number, antes: Carril, nuevo: Carril) {
  const falta = xCarril(antes) - x
  return Math.sign(falta) === Math.sign(nuevo - antes) ? (Math.abs(falta) / ANCHO_CARRIL) * CAMBIO : 0
}

/** Whether a car `rel` metres ahead, closing at `v`, is `pico` seconds or less from level with the truck (and not yet past it). */
export const porPasar = (rel: number, v: number, pico: number) => rel > CENTRO && rel - CENTRO <= v * pico
