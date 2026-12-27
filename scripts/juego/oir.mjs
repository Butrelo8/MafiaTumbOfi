#!/usr/bin/env node
// The game's sound, checked without ears: what is fetched before and after the first tap, and the level at the output while playing,
// muted, paused, hidden and crashed. Prints one line a step and exits 1 if one is wrong. Run it again when the loops are replaced.
//   PW=... CHROME=... WSLENV=PW:CHROME node scripts/juego/oir.mjs <page url>
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const [url] = process.argv.slice(2)
if (!url) throw new Error('usage: node scripts/juego/oir.mjs <page url>')
if (process.platform !== 'win32') {
  const win = execFileSync('wslpath', ['-w', fileURLToPath(import.meta.url)]).toString().trim()
  try { execFileSync('node.exe', [win, url], { stdio: 'inherit' }) } catch { process.exit(1) }
  process.exit(0)
}

const { chromium } = createRequire(import.meta.url)(process.env.PW)
/** Puts a meter on whatever is wired to the speakers. */
const medidor = () => {
  const conectar = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (destino, ...resto) {
    if (destino === this.context.destination) {
      const a = this.context.createAnalyser()
      a.fftSize = 2048
      conectar.call(this, a)
      window.__audio = { ctx: this.context, a }
    }
    return conectar.call(this, destino, ...resto)
  }
  window.__nivel = async () => {
    if (!window.__audio) return { estado: 'sin audio', pico: 0 }
    const d = new Float32Array(2048)
    let pico = 0
    for (let i = 0; i < 12; i++) {
      await new Promise((ok) => setTimeout(ok, 40))
      window.__audio.a.getFloatTimeDomainData(d)
      for (const v of d) pico = Math.max(pico, Math.abs(v))
    }
    // a stopped context keeps its last block: what counts then is that it is stopped
    return { estado: window.__audio.ctx.state, pico: window.__audio.ctx.state === 'running' ? +pico.toFixed(4) : 0 }
  }
  // keeps clear of the cars until told to let go, so that a step is not cut short by a crash
  window.__maneja = true
  setInterval(() => {
    const e = window.__juego?.estado()
    if (!window.__maneja || !e || e.fase !== 'jugando') return
    // the trailer truck is long: it takes its lane from further off and for longer
    const ocupado = (c, hasta) => e.cosas.some((o) => (o.tipo === 'coche' || o.tipo === 'camion') && o.carril === c
      && window.__juego.rel(o) > (o.tipo === 'camion' ? -12 : -5) && window.__juego.rel(o) < hasta + (o.tipo === 'camion' ? 10 : 0))
    const objetivo = [0, 1, 2].filter((c) => !ocupado(c, 34)).sort((a, b) => Math.abs(a - e.carril) - Math.abs(b - e.carril))[0] ?? e.carril
    const paso = e.carril + Math.sign(objetivo - e.carril)
    if (paso !== e.carril && !ocupado(paso, 12)) dispatchEvent(new KeyboardEvent('keydown', { key: paso < e.carril ? 'ArrowLeft' : 'ArrowRight' }))
  }, 120)
  // the engine's loops, so that their pitch can be read
  window.__lazos = []
  window.AudioBufferSourceNode = class extends AudioBufferSourceNode {
    constructor(c, o) {
      super(c, o)
      if (o?.loop) window.__lazos.push(this)
    }
  }
  window.__oculta = (si) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => si })
    document.dispatchEvent(new Event('visibilitychange'))
  }
}

const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
await ctx.addInitScript(medidor)
const page = await ctx.newPage()
let pedidos = [], mal = 0
const errores = []
page.on('pageerror', (e) => errores.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' || /sin sonido/.test(m.text())) errores.push(m.text()) })
page.on('request', (r) => { if (r.url().includes('/juego/sonido/')) pedidos.push(new URL(r.url()).pathname.split('/').pop()) })
const paso = (nombre, bien, dato) => { if (!bien) mal++; console.log(bien ? 'ok  ' : 'MAL ', nombre, JSON.stringify(dato)) }
const nivel = () => page.evaluate(() => window.__nivel())
const abrir = async () => {
  pedidos = []
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__juego, null, { timeout: 90000, polling: 200 })
  await page.waitForTimeout(1500)
}

// files that come late, after the run has started: the engine must still wind up from 0.7 of its pitch
await page.route('**/juego/sonido/**', async (r) => { await new Promise((ok) => setTimeout(ok, 1200)); await r.continue() })
await abrir()
await page.tap('#jugar')
await page.waitForFunction(() => window.__lazos.length === 3, null, { timeout: 15000, polling: 20 })
await page.waitForTimeout(70)
const ritmo = await page.evaluate(() => +window.__lazos[0].playbackRate.value.toFixed(2))
paso('late files: the engine still winds up', ritmo < 0.88, { ritmo })
await page.unroute('**/juego/sonido/**')

await abrir()
paso('nothing fetched before the first tap', !pedidos.length, pedidos)
await page.tap('#jugar')
await page.waitForTimeout(1500)
paso('all ten files after it', new Set(pedidos).size === 10, pedidos.length)
let n = await nivel()
paso('engine sounds while playing', n.pico > 0.01, n)
await page.tap('#sonido')
await page.waitForTimeout(300)
n = await nivel()
paso('muted is silent', n.pico < 0.001, n)
await page.tap('#sonido')
await page.waitForTimeout(300)
n = await nivel()
paso('unmuted sounds again', n.pico > 0.01, n)
await page.evaluate(() => window.__oculta(true))
await page.waitForTimeout(300)
n = await nivel()
paso('hidden tab is silent', n.estado === 'suspended', n)
await page.evaluate(() => window.__oculta(false))
await page.waitForTimeout(500)
n = await nivel()
paso('still silent on the pause screen', n.estado === 'suspended' && await page.isVisible('#pausa'), n)
await page.tap('#seguir')
await page.waitForTimeout(300)
n = await nivel()
paso('sounds after Seguir', n.pico > 0.01, n)
// let go of the wheel: the truck runs into something
await page.evaluate(() => { window.__maneja = false })
await page.waitForFunction(() => window.__juego.estado().fase === 'fin', null, { timeout: 120000, polling: 200 })
await page.waitForTimeout(2000)
n = await nivel()
paso('engine stopped on the score screen', n.pico < 0.002, n)
await page.evaluate(() => window.__oculta(true))
await page.waitForTimeout(300)
n = await nivel()
paso('hidden on the score screen is stopped', n.estado === 'suspended', n)
await page.evaluate(() => window.__oculta(false))
await page.waitForTimeout(300)
await page.tap('#sonido') // leave it muted
await abrir()
paso('mute is remembered', await page.getAttribute('#sonido', 'aria-pressed') === 'true', await page.getAttribute('#sonido', 'aria-pressed'))
await page.tap('#jugar')
await page.waitForTimeout(1200)
paso('muted, nothing is fetched', !pedidos.length, pedidos)
await page.tap('#sonido')
await page.waitForTimeout(1500)
n = await nivel()
paso('unmuting mid-run fetches and sounds', new Set(pedidos).size === 10 && (n.pico > 0.01 || (await page.evaluate(() => window.__juego.estado().fase)) !== 'jugando'), { ...n, pedidos: pedidos.length })
paso('no errors', !errores.length, errores)
await browser.close()
process.exit(mal ? 1 : 0)
