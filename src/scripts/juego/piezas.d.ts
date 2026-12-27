// Helpers private to vivoSecciones.ts. The game's bundle (src/pages/juego/juego.js.ts) exports them at build time, so the
// live scene's own file and its output stay as they are.
declare module 'vivo-piezas' {
  import type { Box3, Material, Mesh, Object3D, Scene, Texture, WebGLRenderer, BufferGeometry, Group } from 'three'
  export function fusionar(g: Object3D, corta: (o: Object3D) => boolean, negro?: (caja: { lo: number[]; hi: number[] }) => boolean): Set<Material>
  export function mundoHorneado(texturas: Texture[], fundir: (m: Material) => Material): Group
  export function charcoFaros(t: Texture): Mesh<BufferGeometry>
  export function vidrios(o: Object3D): void
  export function ocluirCabina(g: Object3D): void
  export function reflejarLunas(o: Object3D): void
  export function cargarNoche(renderer: WebGLRenderer, scene: Scene): Promise<void>
  export function entornoProvisional(renderer: WebGLRenderer): Promise<Texture>
  export function ranurasDefensa(caja: { lo: number[]; hi: number[] }): boolean
  export const CAJA_CABINA: Box3
}
