import { CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Raycaster, SRGBColorSpace, Vector2, Vector3 } from 'three'

/** Rear plate and its pointer target travel with the truck; the DOM link owns navigation and tracking. */
export function placaWhatsApp(camion: Object3D, cam: PerspectiveCamera, canvas: HTMLCanvasElement) {
  const dibujo = document.createElement('canvas')
  dibujo.width = 512; dibujo.height = 256
  const c = dibujo.getContext('2d')!
  c.fillStyle = '#f1e8d2'; c.fillRect(0, 0, 512, 256)
  c.strokeStyle = '#1a1916'; c.lineWidth = 12; c.strokeRect(10, 10, 492, 236)
  c.fillStyle = '#161713'; c.textAlign = 'center'
  c.font = 'bold 38px sans-serif'; c.fillText('MAFIA TUMBADA', 256, 66, 440)
  c.font = 'bold 78px sans-serif'; c.fillText('CONTRATAR', 256, 154, 440)
  c.font = 'bold 35px sans-serif'; c.fillText('WHATSAPP', 256, 210, 440)
  const textura = new CanvasTexture(dibujo)
  textura.colorSpace = SRGBColorSpace
  const placa = new Mesh(new PlaneGeometry(.58, .29), new MeshBasicMaterial({ map: textura, side: DoubleSide, toneMapped: false }))
  placa.name = 'placa_whatsapp'; placa.userData.solo = true
  placa.position.copy(camion.worldToLocal(new Vector3(1.72, .70, 2.01)))
  camion.add(placa)

  // the tail-light material arrives with the exterior cut (parada-carroceria.glb), after this runs: look it up on the first flash
  const luces: MeshStandardMaterial[] = [], intensidades: number[] = []
  const buscar = () => camion.traverse((o) => {
    const m = (o as Mesh).material as MeshStandardMaterial | undefined
    if (m?.name === 'web_luz_calavera' && !luces.includes(m)) { luces.push(m); intensidades.push(m.emissiveIntensity) }
  })
  let timers: number[] = []
  const flash = () => {
    if (!luces.length) buscar()
    timers.forEach(clearTimeout)
    const poner = (encendida: boolean) => luces.forEach((m, i) => { m.emissiveIntensity = intensidades[i] * (encendida ? 3 : 1) })
    poner(true)
    timers = [120, 240, 360].map((ms, i) => window.setTimeout(() => poner(i === 1), ms))
  }
  const rayo = new Raycaster(), punto = new Vector2()
  const toca = (e: PointerEvent) => {
    if ((e.target as Element | null)?.closest('a, button')) return false
    const r = canvas.getBoundingClientRect()
    punto.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2)
    rayo.setFromCamera(punto, cam)
    return rayo.intersectObject(placa).length > 0
  }
  let encima = false, inicio: [number, number] | null = null
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    const ahora = toca(e)
    if (ahora && !encima) flash()
    encima = ahora
    canvas.style.cursor = ahora ? 'pointer' : ''
  })
  window.addEventListener('pointerdown', (e) => { inicio = toca(e) ? [e.clientX, e.clientY] : null })
  window.addEventListener('pointerup', (e) => {
    if (inicio && Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]) < 10 && toca(e)) {
      document.getElementById('placa-whatsapp')?.click()
    }
    inicio = null
  })
  window.addEventListener('pointercancel', () => { inicio = null })
}
