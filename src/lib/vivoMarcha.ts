/** Ticket 47: what the instrument glass reads. The speed is the road's own (vivo.json's `velocidad`, m/s) in km/h, drifting a few
 * km/h; the needle follows it slowly. The glass is redrawn only when a shown value changes, a few times a second at most. */

export interface Lectura { kmh: number; rpm: number }

/** Least time between two redraws, seconds. */
export const ENTRE_DIBUJOS = 0.25
/** The needle's smallest step, x1000/min (0.02 is 0.65 degrees of the dial). */
const PASO_AGUJA = 0.02
/** Top gear: km/h per 1000 rpm, so the cruise sits near 1,300. */
const KMH_POR_MIL = 53
/** How slowly the needle follows, seconds. */
const RETARDO = 1.2

const aguja = (rpm: number) => Math.round(rpm / PASO_AGUJA) * PASO_AGUJA

/** km/h `t` seconds into the ride: exactly `base` at 0, then up to about 3 km/h either side, eased in over 4 s. */
export function velocidadEn(base: number, t: number) {
  const u = Math.min(1, Math.max(0, t / 4)), entrada = u * u * (3 - 2 * u)
  return base + entrada * (2.2 * Math.sin(t * 0.21) + 1.1 * Math.sin(t * 0.53))
}

/** `velocidad` in m/s. `inicial` is what the glass is first drawn with (and all it ever shows in the still, or with no ride). */
export function crearMarcha(velocidad: number) {
  const base = velocidad * 3.6
  let rpm = base / KMH_POR_MIL, desde = 0
  const inicial: Lectura = { kmh: Math.round(base), rpm: aguja(rpm) }
  let dibujada = inicial
  return {
    inicial,
    /** `t` seconds of ride, `dt` since the last call, `vivo` false while nothing may move (Reduce Motion, a frozen still).
     * Returns what to draw, or null when the glass stays as it is. */
    tic(t: number, dt: number, vivo: boolean): Lectura | null {
      if (!vivo) return null
      const kmh = velocidadEn(base, t)
      rpm += (kmh / KMH_POR_MIL - rpm) * (1 - Math.exp(-dt / RETARDO))
      desde += dt
      const nueva: Lectura = { kmh: Math.round(kmh), rpm: aguja(rpm) }
      if (desde < ENTRE_DIBUJOS || (nueva.kmh === dibujada.kmh && nueva.rpm === dibujada.rpm)) return null
      desde = 0
      dibujada = nueva
      return nueva
    },
  }
}
