// /juego/: the run, the controls and the screens. The rules are in lib/juegoPatrones.ts, the picture in ./escena.ts.
import { alcanza, ANCHO_CARRIL, CAMION, choca, crearPista, ENTRA, LIBRE, mover, PUNTOS, rapidez, relDe, SALE, volante, VUELTA, xCarril, type Carril, type Cosa } from '../../lib/juegoPatrones'
import { esGrande } from '../../lib/juegoTrafico'
import { esperaCarril, porPasar } from '../../lib/juegoSonido'
import { crearEscena } from './escena'
import { crearSonido } from './sonido'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const lienzo = $<HTMLCanvasElement>('lienzo'), jugar = $<HTMLButtonElement>('jugar'), fin = $('fin'), pausa = $('pausa')
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches
const RECORD = 'juego_record'
const sonido = crearSonido($<HTMLButtonElement>('sonido'))

// a blocked store (private mode, cookies off) only loses the record
const leerRecord = () => { try { return Number(localStorage.getItem(RECORD)) || 0 } catch { return 0 } }
const guardarRecord = (n: number) => { try { localStorage.setItem(RECORD, String(n)) } catch {} }
const numero = (n: number) => n.toLocaleString('es-MX')

let fase: 'cargando' | 'listo' | 'jugando' | 'pausa' | 'choque' | 'fin' = 'cargando'
let s = 0, x = 0, carril: Carril = 1, t = 0, ladeo = 0, sacudida = 0, horizonte = 0, puntos = 0, record = leerRecord()
let cosas: Cosa[] = []
/** Holds a swipe made beside the toll plaza's islands. */
const reten = volante()
/** The last row of cars whose pass has sounded. */
let pasada = 0
const juntado = { moneda: 0, fresa: 0, alien: 0 }
let siguiente = crearPista(1)
let escena: Awaited<ReturnType<typeof crearEscena>>

const marcador = () => {
  $('puntos').textContent = numero(puntos)
  $('record').textContent = numero(Math.max(record, puntos))
}
const llenar = () => { while (horizonte < s + 220) { const fila = siguiente(); cosas.push(...fila); horizonte = fila[0].d } }

function reiniciar() {
  s = x = ladeo = sacudida = horizonte = puntos = pasada = 0
  carril = 1
  cosas = []
  reten.olvidar()
  juntado.moneda = juntado.fresa = juntado.alien = 0
  // no truck on the road until its model can be drawn
  siguiente = crearPista((Math.random() * 2 ** 32) >>> 0, () => escena.hayCamion())
  llenar()
  marcador()
}

function empezar() {
  if (fase !== 'listo') reiniciar() // the first run is the road already showing behind the start screen
  fase = 'jugando'
  for (const e of [$('inicio'), fin, pausa]) e.hidden = true
  sonido.empezar()
  escena.cargarProps() // the roadside's models, never part of the first load
}

function chocar() {
  fase = 'choque'
  sacudida = 1
  sonido.chocar()
  const nuevo = puntos > record
  if (nuevo) guardarRecord((record = puntos))
  marcador()
  $('total').textContent = numero(puntos)
  const n = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`
  $('detalle').textContent = [
    nuevo ? '¡Nuevo récord!' : `Tu récord: ${numero(record)}`,
    n(juntado.moneda, 'moneda', 'monedas'),
    ...(juntado.fresa ? [n(juntado.fresa, 'fresa', 'fresas')] : []),
    ...(juntado.alien ? [n(juntado.alien, 'alien', 'aliens')] : []),
  ].join(' · ')
  $('compartir').textContent = 'Compartir'
  // the screen comes up under a thumb that may still be tapping: nothing on it answers for a moment
  setTimeout(() => {
    fin.hidden = false
    fin.inert = true
    sonido.puntaje()
    setTimeout(() => { fin.inert = false; $('otra').focus({ preventScroll: true }); fase = 'fin' }, 600)
  }, 350)
}

function avanzar(dt: number) {
  const v = rapidez(s), antes = x, suelto = reten.soltar(s)
  if (suelto) girar(suelto)
  s += v * dt
  x = mover(x, carril, dt)
  // the body leans out of a lane change
  const meta = reducido || !dt ? 0 : ((x - antes) / dt) * 0.0025
  ladeo += (meta - ladeo) * Math.min(1, dt * 12)
  llenar()
  let quedan = 0
  for (const c of cosas) {
    const rel = relDe(c, s), dx = xCarril(c.carril) - x, camion = c.tipo === 'camion', grande = esGrande(c)
    if (c.tipo === 'coche' || c.tipo === 'camion') {
      if (fase === 'jugando' && choca(rel, dx, grande)) chocar()
      // one pass a row, for the cars beside the lane the truck is taking; the trailer truck's comes as its tail does
      else if (fase === 'jugando' && c.d > pasada && c.carril !== carril
        && (camion ? porPasar(rel - CAMION.largo / 2 + 2.2, v * (1 + CAMION.deriva), sonido.picoPase()) : porPasar(rel, v, sonido.picoPase()))) {
        pasada = c.d
        sonido.pase(cosas.filter((o) => o.tipo === c.tipo && o.d === c.d && o.carril !== carril).length)
      }
    } else if (fase === 'jugando' && alcanza(rel, dx)) {
      juntado[c.tipo]++
      if (c.tipo === 'moneda') sonido.moneda()
      else sonido.bonus(c.tipo)
      puntos += PUNTOS[c.tipo]
      marcador()
      continue
    }
    if (rel > (camion ? -30 : -16)) cosas[quedan++] = c
  }
  cosas.length = quedan
}

let antes = performance.now()
const tiempos: number[] = []
function cuadro(ahora: number) {
  const ms = ahora - antes, dt = Math.min(0.05, Math.max(0, ms / 1000))
  antes = ahora
  if (fase === 'jugando') {
    t += dt
    avanzar(dt)
    if (tiempos.length < 6000) tiempos.push(ms)
    escena.sondeo(ms)
  } else if (sacudida > 0) {
    sacudida = Math.max(0, sacudida - dt / 0.4)
    ladeo *= 0.9
  }
  sonido.motor(rapidez(s))
  escena.dibujar(s, x, cosas, t, ladeo, sacudida, fase === 'jugando')
  requestAnimationFrame(cuadro)
}

// ---- controls
const girar = (lado: number) => {
  if (fase !== 'jugando') return
  const nuevo = Math.max(0, Math.min(2, carril + lado)) as Carril
  if (nuevo === carril) return reten.olvidar()
  // with no plaza on the road (its models late or lost) there is nothing to hold a swipe for
  if (escena.hayPlaza() && !reten.pedir(lado, s, rapidez(s), Math.abs(xCarril(nuevo) - x) / ANCHO_CARRIL)) return
  sonido.carril(esperaCarril(x, carril, nuevo))
  carril = nuevo
}
// a swipe moves as soon as it is far enough, once per finger; a touch that never travels is a tap on one half of the screen
const dedos = new Map<number, { x: number; y: number; usado: boolean }>()
lienzo.addEventListener('pointerdown', (e) => dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, usado: false }))
lienzo.addEventListener('pointermove', (e) => {
  const d = dedos.get(e.pointerId)
  if (!d || d.usado) return
  const dx = e.clientX - d.x
  if (Math.abs(dx) < 24 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return
  d.usado = true
  girar(Math.sign(dx))
})
lienzo.addEventListener('pointerup', (e) => {
  const d = dedos.get(e.pointerId)
  dedos.delete(e.pointerId)
  if (d && !d.usado && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 24) girar(e.clientX < innerWidth / 2 ? -1 : 1)
})
lienzo.addEventListener('pointercancel', (e) => dedos.delete(e.pointerId))
addEventListener('keydown', (e) => {
  const lado = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1 }[e.key.length === 1 ? e.key.toLowerCase() : e.key]
  if (!lado || e.repeat || e.metaKey || e.ctrlKey || e.altKey || fase !== 'jugando') return
  e.preventDefault()
  girar(lado)
})

jugar.addEventListener('click', empezar)
$('otra').addEventListener('click', empezar)
$('seguir').addEventListener('click', () => { fase = 'jugando'; pausa.hidden = true; sonido.seguir() })
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || fase !== 'jugando') return
  fase = 'pausa'
  pausa.hidden = false
  sonido.pausar()
  dedos.clear()
})
$('compartir').addEventListener('click', async () => {
  const url = `${location.origin}/juego/`, text = `Hice ${numero(puntos)} puntos en la troca de Mafia Tumbada`
  try {
    if (navigator.share) await navigator.share({ title: 'Mafia Tumbada', text, url })
    else { await navigator.clipboard.writeText(`${text}: ${url}`); $('compartir').textContent = 'Enlace copiado' }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') $('compartir').textContent = 'No se pudo compartir'
  }
})

marcador()
addEventListener('resize', () => escena?.ajustar())
crearEscena(lienzo, reducido).then((e) => {
  escena = e
  reiniciar()
  fase = 'listo'
  jugar.disabled = false
  jugar.textContent = 'Jugar'
  antes = performance.now()
  requestAnimationFrame(cuadro)
  // for the drive script (scripts/juego/probar.mjs)
  Object.assign(window, { __juego: { estado: () => ({ fase, s, x, carril, puntos, record, cosas }), tiempos, medida: e.medida, props: e.propsListos, plaza: { ENTRA, SALE, LIBRE, VUELTA }, rel: (c: Cosa) => relDe(c, s) } })
}).catch((e) => {
  console.error('[juego]', e)
  jugar.textContent = 'No se pudo cargar'
  $('aviso').textContent = 'Recarga la página o prueba en otro navegador.'
})
