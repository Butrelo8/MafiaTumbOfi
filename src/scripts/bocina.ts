/** The horn is synthesized only after the visitor opts in and activates a booking link. */
export function bocina() {
  if (document.getElementById('sonido')?.getAttribute('aria-pressed') !== 'true') return
  const audio = new AudioContext()
  const gain = audio.createGain()
  gain.gain.setValueAtTime(.08, audio.currentTime)
  gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .25)
  gain.connect(audio.destination)
  for (const frequency of [220, 277]) {
    const osc = audio.createOscillator()
    osc.type = 'sawtooth'; osc.frequency.value = frequency
    osc.connect(gain); osc.start(); osc.stop(audio.currentTime + .25)
    if (frequency === 277) osc.onended = () => { void audio.close() }
  }
}
