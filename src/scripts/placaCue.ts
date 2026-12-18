/** "Toca la placa para escribirnos": shown to touch visitors once the rear-plate stop is current and the scene has drawn, gone after the first tap on the plate. */
export function placaCue() {
  const cue = document.getElementById('placa-cue')
  const parada = document.getElementById('p-placa')
  if (!cue || !parada) return
  const tactil = matchMedia('(pointer: coarse)'), quieto = matchMedia('(prefers-reduced-motion: reduce)')
  let tocada = false, espera = 0
  const evaluar = () => {
    cue.hidden = tocada || !tactil.matches || quieto.matches || document.documentElement.dataset.listo !== '1' || parada.getAttribute('aria-current') !== 'true'
  }
  // a short settle so the cue does not appear while the camera is still moving in
  // mark() in escena.astro rewrites aria-current on every scroll event, same value included: react only to a real change
  let visto = ''
  const pronto = () => {
    const ahora = parada.getAttribute('aria-current') + document.documentElement.dataset.listo
    if (ahora === visto) return
    visto = ahora; cue.hidden = true; clearTimeout(espera); espera = window.setTimeout(evaluar, 400)
  }
  const mira = new MutationObserver(pronto)
  mira.observe(parada, { attributes: true, attributeFilter: ['aria-current'] })
  mira.observe(document.documentElement, { attributes: true, attributeFilter: ['data-listo'] })
  document.getElementById('placa-whatsapp')?.addEventListener('click', () => { tocada = true; cue.hidden = true })
  pronto()
}
