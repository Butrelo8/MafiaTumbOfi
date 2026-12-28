import type { Cosa } from './juegoPatrones'

export const MODELOS_TRAFICO = [
  { archivo: '/juego/trafico-c1-sedan.glb', grande: false, sombra: true, lucesCola: true },
  { archivo: '/juego/trafico-c2-compacto.glb', grande: false, sombra: true, lucesCola: true },
  { archivo: '/juego/trafico-c3-pickup.glb', grande: false, sombra: true, lucesCola: true },
  { archivo: '/juego/trafico-c4-van.glb', grande: false, sombra: true, lucesCola: true },
  { archivo: '/juego/trafico-c5-camion-caja.glb', grande: true, sombra: true, lucesCola: true },
  { archivo: '/juego/trafico-c6-autobus.glb', grande: true, sombra: true, lucesCola: true },
] as const

export const PINTURAS = [0xd6d2c5, 0xa24838, 0x527ca2, 0x969b9b, 0xb4914c]

const LARGO_NORMAL = 4.4, ANCHO_NORMAL = 3.8
const LARGO_GRANDE = 16.03, ANCHO_GRANDE = 4.5

/** Render-only mix of the existing model and paint draws; the seeded traffic pattern stays untouched. */
export function modeloTrafico(c: Pick<Cosa, 'modelo' | 'color'>) {
  return (c.modelo * 5 + c.color) % MODELOS_TRAFICO.length
}

export function esGrande(c: Pick<Cosa, 'tipo' | 'modelo' | 'color'>) {
  return c.tipo === 'camion' || (c.tipo === 'coche' && MODELOS_TRAFICO[modeloTrafico(c)].grande)
}

/** Keep a model inside its current collision width and length. */
export function escalaTrafico(modelo: number, largo: number, ancho: number) {
  const grande = MODELOS_TRAFICO[modelo].grande
  return Math.min(1, (grande ? LARGO_GRANDE : LARGO_NORMAL) / largo, (grande ? ANCHO_GRANDE : ANCHO_NORMAL) / ancho)
}

/** Adjacent cars in one row get different paints without consuming or changing a pattern draw. */
export function pinturaTrafico(c: Cosa, cosas: readonly Cosa[]) {
  let carrilAnterior = -2, pinturaAnterior = -1
  for (const auto of cosas.filter((o) => o.tipo === 'coche' && o.d === c.d).sort((a, b) => a.carril - b.carril)) {
    let pintura = auto.color % PINTURAS.length
    if (auto.carril === carrilAnterior + 1 && pintura === pinturaAnterior) pintura = (pintura + 1) % PINTURAS.length
    if (auto === c) return pintura
    carrilAnterior = auto.carril
    pinturaAnterior = pintura
  }
  return c.color % PINTURAS.length
}
