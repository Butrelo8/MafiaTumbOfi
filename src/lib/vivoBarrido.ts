// Pole z relative to the dashboard; the world moves in positive three.js z.
export function barridoPoste(z: number) {
  const u = (z + 10) / 20
  return { x: 0.75 + 2.0 * u, fuerza: Math.max(0, Math.min(1, u * 5, (1 - u) * 5)) }
}

export function atenuarBarrido(actual: number, activo: boolean, dt: number) {
  return activo ? Math.min(1, actual + dt / 0.6) : Math.max(0, actual - dt / 0.6)
}
