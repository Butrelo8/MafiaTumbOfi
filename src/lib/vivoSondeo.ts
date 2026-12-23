// Collect a fresh sample on each visit to a stop, only after it is ready and settled. `repetir` samples the same stop again.
export function crearSondeo() {
  let parada = -1, terminado = false
  const muestras: number[] = []
  const sondear = (actual: number, listo: boolean, reposo: boolean, frame: number) => {
    if (actual !== parada) { parada = actual; terminado = false; muestras.length = 0 }
    if (!listo || !reposo || terminado) return null
    muestras.push(frame)
    if (muestras.length <= 60) return null
    terminado = true
    return [...muestras].sort((a, b) => a - b)[30]
  }
  return Object.assign(sondear, { repetir() { terminado = false; muestras.length = 0 } })
}

/** A slow GPU, by a stop's median frame time: past 40 ms. A 30 fps cap (Low Power Mode on an iPhone or a Mac, 33.3 ms) is not one,
 * and 33.3 ms is the frame budget. */
export function lento(mediana: number) {
  return mediana > 40
}

/** The DPR a phone steps down to after a stop's median frame time, or null to stay. One notch per probe. */
export function dprTelefono(mediana: number, dpr: number) {
  return lento(mediana) ? [2, 1.5, 1.25, 1].find((d) => d < dpr) ?? null : null
}
