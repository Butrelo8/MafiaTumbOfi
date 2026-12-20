/** "WhatsApp · Toca la placa": shown to touch visitors while the plate is attached and the camera rests on rear B (placaWhatsApp.ts
 * sets `data-placa` on <html> from the same check that gates the raycast), gone after the first tap on the plate. */
export function placaCue() {
  const cue = document.getElementById('placa-cue')
  if (!cue) return
  const tactil = matchMedia('(pointer: coarse)'), quieto = matchMedia('(prefers-reduced-motion: reduce)')
  let tocada = false
  const evaluar = () => { cue.hidden = tocada || !tactil.matches || quieto.matches || document.documentElement.dataset.placa !== '1' }
  new MutationObserver(evaluar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-placa'] })
  document.getElementById('placa-whatsapp')?.addEventListener('click', () => { tocada = true; cue.hidden = true })
  evaluar()
}
