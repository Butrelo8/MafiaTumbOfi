import { BoxGeometry, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Raycaster, SRGBColorSpace, TextureLoader, Vector2, Vector3 } from 'three'

const PROFUNDO = .365 // m; shoulder rays hit at .37101 / .37109 with the face 6 mm proud

/** Rear plate and its pointer target travel with the truck; the DOM link owns navigation and tracking. `elegible` says the camera
 * rests on rear B: outside it the plate neither flashes nor books. The returned `revisar` runs each frame to drop a stale hover. */
export function placaWhatsApp(camion: Object3D, cam: PerspectiveCamera, canvas: HTMLCanvasElement, elegible: () => boolean, compilar: (o: Object3D) => Promise<unknown> = () => Promise.resolve()) {
  // the Veracruz face from blender/placa_veracruz.py (1024x512 WebP, rounded corners transparent); the plate joins the truck once it loads
  // the white is tinted a little (0xe6e1d3 x the face) so the sheet stops blowing out against the dark body
  const placa = new Mesh(new PlaneGeometry(.58, .29), new MeshBasicMaterial({ color: 0xe6e1d3, side: DoubleSide, toneMapped: false, transparent: true, alphaTest: .5 }))
  placa.name = 'placa_whatsapp'; placa.userData.solo = true
  placa.position.copy(camion.worldToLocal(new Vector3(1.72, .70, 2.01)))
  // a shallow dark backing from the bumper shoulders to just behind the face (one extra opaque draw); it is not a raycast target
  const respaldo = new Mesh(new BoxGeometry(.62, .33, PROFUNDO), new MeshStandardMaterial({ color: 0x0b0b0c, roughness: .75, metalness: .15 }))
  respaldo.name = 'placa_respaldo'; respaldo.userData.solo = true
  respaldo.position.copy(placa.position); respaldo.position.z -= .006 + PROFUNDO / 2 // the face stands 6 mm proud of it
  new TextureLoader().load('/vivo/placa-veracruz.webp', (textura) => {
    textura.colorSpace = SRGBColorSpace; textura.anisotropy = 8
    placa.material.map = textura; placa.material.needsUpdate = true
    // built before it joins the truck, so no frame waits for its shader
    compilar(new Object3D().add(placa, respaldo)).catch((e) => console.warn('[vivo] placa', e)).finally(() => camion.add(placa, respaldo))
  })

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
    if (!elegible() || !placa.parent || (e.target as Element | null)?.closest('a, button')) return false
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
  return { revisar() { // each frame: leaving rear B clears the hover, the cursor and a press that began there
    const lista = elegible() && !!placa.parent
    if (document.documentElement.dataset.placa !== (lista ? '1' : '0')) document.documentElement.dataset.placa = lista ? '1' : '0' // placaCue.ts reads it
    if (lista) return
    encima = false; inicio = null
    if (canvas.style.cursor) canvas.style.cursor = ''
  } }
}
