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

/** The DPR a phone steps down to after a stop's median frame time, or null to stay. It stays up to 40 ms: a 30 fps cap (iOS Low
 * Power Mode, 33.3 ms) is not a slow GPU, and 33.3 ms is the frame budget. One notch per probe. */
export function dprTelefono(mediana: number, dpr: number) {
  return mediana > 40 ? [2, 1.5, 1.25, 1].find((d) => d < dpr) ?? null : null
}
