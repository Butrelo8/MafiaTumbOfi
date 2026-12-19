// Collect a fresh sample on each visit to a stop, only after it is ready and settled.
export function crearSondeo() {
  let parada = -1, terminado = false
  const muestras: number[] = []
  return (actual: number, listo: boolean, reposo: boolean, frame: number) => {
    if (actual !== parada) { parada = actual; terminado = false; muestras.length = 0 }
    if (!listo || !reposo || terminado) return null
    muestras.push(frame)
    if (muestras.length <= 60) return null
    terminado = true
    return [...muestras].sort((a, b) => a - b)[30]
  }
}
