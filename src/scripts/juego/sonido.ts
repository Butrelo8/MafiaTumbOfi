// The game's sound. Nothing is made or fetched until a first tap or key, so it is not part of the first load; muted, nothing is fetched
// at all. The files and their numbers are in public/juego/sonido/ (swap the loops there, keeping the names).
import { mezcla, tono, type Ficha } from '../../lib/juegoSonido'

const BASE = '/juego/sonido/'
const CLAVE = 'juego_silencio'
const UNICOS = ['coin', 'bonus', 'lane', 'crash', 'score', 'pass'] as const
type Unico = (typeof UNICOS)[number]
/** The limiter's ceiling and ratio; a compressor adds its own makeup gain, which `recorte` takes back off. */
const TECHO = -2.5, RAZON = 20

export function crearSonido(boton: HTMLButtonElement) {
  let ctx: AudioContext | null = null, maestro: GainNode, motorGain: GainNode
  let ficha: Ficha | null = null, cargando = false
  let motores: { fuente: AudioBufferSourceNode; gana: GainNode }[] = []
  const buffers = new Map<Unico, AudioBuffer>()
  // a blocked store only loses the choice
  let mudo = false, detenido = false, arranque: number | null = null, choque: number | null = null, monedas = 0
  try { mudo = localStorage.getItem(CLAVE) === '1' } catch {}
  const pintar = () => boton.setAttribute('aria-pressed', String(mudo))
  pintar()

  const bajar = async (nombre: string) => {
    const r = await fetch(BASE + nombre)
    if (!r.ok) throw new Error(`${nombre}: ${r.status}`)
    return r
  }
  const decodificar = async (nombre: string) => ctx!.decodeAudioData(await (await bajar(nombre)).arrayBuffer())

  async function cargar() {
    if (cargando || mudo || !ctx) return
    cargando = true
    try {
      const f: Ficha = await (await bajar('sounds.json')).json()
      const lazos = await Promise.all(f.engine.loops.map((l) => decodificar(l.file)))
      await Promise.all(UNICOS.map(async (n) => buffers.set(n, await decodificar(`${n}.m4a`))))
      maestro.gain.value = mudo ? 0 : f.master.gain
      // all three start on the same instant and keep running, silent ones too: their engine cycles are lined up
      const ya = ctx.currentTime + 0.05
      motores = lazos.map((buffer, i) => {
        const fuente = new AudioBufferSourceNode(ctx!, { buffer, loop: true, loopStart: f.engine.loops[i].loopStart, loopEnd: f.engine.loops[i].loopEnd })
        const gana = new GainNode(ctx!, { gain: 0 })
        fuente.connect(gana).connect(motorGain)
        fuente.start(ya)
        return { fuente, gana }
      })
      ficha = f
      // a run already going winds up from now, not from when the files were still on their way
      if (arranque !== null) arranque = ctx.currentTime
    } catch (e) {
      console.warn('[juego] sin sonido', e) // the game goes on without it
    }
  }

  /** Runs or stops the clock: stopped on pause and while the tab is hidden. */
  function reloj() {
    if (!ctx) return
    if (detenido || document.hidden) ctx.suspend().catch(() => {})
    else ctx.resume().catch(() => {})
  }

  /** From a tap or a key: a browser only lets sound start from one. */
  function gesto() {
    if (!ctx) {
      ctx = new AudioContext()
      maestro = new GainNode(ctx, { gain: 0 })
      motorGain = new GainNode(ctx, { gain: 0 })
      const limite = new DynamicsCompressorNode(ctx, { threshold: TECHO, knee: 0, ratio: RAZON, attack: 0.003, release: 0.1 })
      const recorte = new GainNode(ctx, { gain: 10 ** ((0.6 * TECHO * (1 - 1 / RAZON)) / 20) })
      motorGain.connect(maestro).connect(limite).connect(recorte).connect(ctx.destination)
    }
    reloj()
    cargar()
  }

  function tocar(nombre: Unico, { ritmo = 1, fuerza = 1, espera = 0 } = {}) {
    const buffer = buffers.get(nombre)
    if (!ficha || !ctx || !buffer || mudo || ctx.state !== 'running') return
    const fuente = new AudioBufferSourceNode(ctx, { buffer, playbackRate: ritmo })
    fuente.connect(new GainNode(ctx, { gain: ficha.gains[nombre] * fuerza })).connect(maestro)
    fuente.start(ctx.currentTime + espera)
  }

  boton.addEventListener('click', () => {
    mudo = !mudo
    try { localStorage.setItem(CLAVE, mudo ? '1' : '0') } catch {}
    pintar()
    gesto()
    if (ctx && ficha) maestro.gain.value = mudo ? 0 : ficha.master.gain
  })
  for (const tipo of ['pointerup', 'click', 'keydown']) addEventListener(tipo, gesto, { capture: true })
  document.addEventListener('visibilitychange', reloj)

  return {
    pausar() { detenido = true; reloj() },
    seguir() { detenido = false; reloj() },
    empezar() { detenido = false; choque = null; monedas = 0; arranque = ctx?.currentTime ?? 0; reloj() },
    chocar() { choque = ctx?.currentTime ?? 0; tocar('crash') },
    /** Every frame: the loops' pitch and share at `v` m/s, winding up in the first 0.6 s and dying in 0.3 s after a crash. */
    motor(v: number) {
      if (!ctx || !ficha || ctx.state !== 'running') return
      const ahora = ctx.currentTime
      const desde = arranque === null ? 0 : ahora - arranque, roto = choque === null ? 0 : Math.min(1, (ahora - choque) / 0.3)
      const giro = (0.7 + 0.3 * Math.min(1, desde / 0.6)) * (1 - 0.5 * roto)
      motorGain.gain.setTargetAtTime(arranque === null ? 0 : Math.min(1, desde / 0.25) * (1 - roto), ahora, 0.015)
      const { loops, pitch_points } = ficha.engine
      const partes = mezcla(loops.map((l) => l.speed_m_s), v), alto = tono(pitch_points, v) * giro
      motores.forEach(({ fuente, gana }, i) => {
        fuente.playbackRate.setTargetAtTime(alto / tono(pitch_points, loops[i].speed_m_s), ahora, 0.02)
        gana.gain.setTargetAtTime(partes[i] * loops[i].gain, ahora, 0.02)
      })
    },
    moneda() { if (ficha) tocar('coin', { ritmo: ficha.coin.rates[monedas++ % ficha.coin.rates.length] }) },
    bonus(tipo: 'fresa' | 'alien') { if (ficha) tocar('bonus', { ritmo: tipo === 'fresa' ? ficha.bonus.strawberry : ficha.bonus.alien }) },
    carril(espera: number) { tocar('lane', { espera }) },
    pase(coches: number) { tocar('pass', { fuerza: coches > 1 ? 1.4 : 1 }) },
    /** Seconds before a car is level at which its pass starts. */
    picoPase: () => ficha?.pass.peak_s ?? 0.5,
    puntaje() { tocar('score') },
  }
}
