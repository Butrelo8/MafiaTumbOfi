#!/usr/bin/env node
// Ticket 25 on the live /escena/ page: the streetlight sweep at stop 1.
//   node barrido.mjs <url> <390|1440> <paso|lento>
// paso:  once the cast is in, the frame loop is held and stepped by hand (one step = 0.05 s of scene time, the dt cap), with the
//        frame probe disabled, so the phase of the pole is known exactly. Samples uPaso / uFuerza (phone strip) or the two pole lights
//        (desktop) per step, measures the pass interval, and captures the dash at left / centre / right / between passes.
// lento: nothing is held; the natural frame probe (SwiftShader is always above 20 ms) must fade the strip to the base bake. Logs the
//        timeline of uFuerza, the pole lights, dpr and the probe string, then captures the dash after the fade.
// Writes <ancho>-25-*.png and barrido-<ancho>-<modo>.json next to this file. Uses the global playwright.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const [url, ancho = '390', modo = 'paso'] = process.argv.slice(2)
const PASOS = ancho === '390' ? 340 : 140
if (!url) { console.error('uso: barrido.mjs <url> <390|1440> <paso|lento>'); process.exit(2) }
const ctx = ancho === '390'
  ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }
  : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const c = await nav.newContext(ctx)
const p = await c.newPage()
const salida = { ancho, modo, errores: [], avisos: [] }
p.on('console', (m) => {
  if (m.type() === 'error') salida.errores.push(m.text().slice(0, 300))
  else if (m.type() === 'warning' && /shader|program|THREE\.WebGL/i.test(m.text())) salida.avisos.push(m.text().slice(0, 300))
})
p.on('pageerror', (e) => salida.errores.push(String(e).slice(0, 300)))
await p.route('**/wa/**', (r) => r.fulfill({ status: 200, contentType: 'text/plain', body: 'stub' }))

await p.addInitScript(() => {
  const raf = window.requestAnimationFrame.bind(window)
  window.__pausa = false
  window.__cola = []
  window.requestAnimationFrame = (cb) => raf((t) => { if (window.__pausa) window.__cola.push(cb); else cb(t) })
  window.__paso = (n) => new Promise((res) => {
    let i = 0
    const go = async () => {
      await new Promise((r) => setTimeout(r, 70)) // steps sharing a vsync timestamp would give dt 0; 70 ms makes dt the 0.05 s cap
      const q = window.__cola.splice(0)
      if (!q.length) { res(i); return }
      raf((t) => { q.forEach((cb) => cb(t)); if (++i < n) go(); else res(i) })
    }
    go()
  })
  // The strip's uniforms: calling the material's onBeforeCompile on a stub hands back the same uniform objects the program uses.
  window.__uni = () => {
    let u = null
    window.__vivo.escena.traverse((o) => {
      for (const m of [].concat(o.material ?? [])) {
        if (!u && m.onBeforeCompile && m.customProgramCacheKey?.() === 'barrido-cabina') {
          const s = { uniforms: {}, vertexShader: '#include <common>#include <project_vertex>', fragmentShader: '#include <common>#include <color_fragment>' }
          m.onBeforeCompile(s)
          u = s.uniforms
        }
      }
    })
    return u
  }
  window.__lectura = () => {
    const v = window.__vivo, u = window.__uni()
    const luces = []
    v.escena.traverse((o) => { if (o.isPointLight && o.color.getHex() === 0xffbd70) luces.push({ visible: o.visible, i: o.intensity, d: o.distance, x: +o.position.x.toFixed(2), z: +o.position.z.toFixed(2) }) })
    const st = v.estado()
    return { pasoEsc: +(performance.now() / 1000).toFixed(2), z: +st.vias.toFixed(3), uPaso: u ? +u.uPaso.value.toFixed(3) : null, uFuerza: u ? +u.uFuerza.value.toFixed(3) : null, luces, dpr: v.dpr, sondeo: v.sondeo, cargado: v.cargado }
  }
})

const espera = (js, max = 900000) => p.waitForFunction(js, null, { timeout: max, polling: 200 })
const foto = (n, clip) => p.screenshot({ timeout: 240000, path: `${aqui}/${ancho}-25-${n}.png`, type: 'png', ...(clip ? { clip } : {}) })
await p.goto(url, { waitUntil: 'commit' })
await espera(() => document.documentElement.dataset.listo === '1')
if (modo === 'paso') await espera(() => { const v = window.__vivo; if (v) v.sondeo = 'harness: sonda apagada'; return !!v && v.cargado })
else await espera(() => window.__vivo?.cargado)
salida.vivo = await p.evaluate(() => ({ telefono: window.__vivo.telefono, calls: window.__vivo.calls, tris: window.__vivo.tris }))

if (modo === 'paso') {
  await p.evaluate(() => { window.__pausa = true })
  await p.waitForTimeout(500)
  await p.evaluate(() => window.__paso(1))
  const info = await p.evaluate(() => fetch('/vivo/vivo.json').then((r) => r.json()).then((d) => ({ velocidad: d.velocidad, periodo: d.periodo })))
  salida.escena = info
  const filas = []
  const objetivos = ancho === '390'
    ? { izq: (r) => r.uFuerza > 0.5 && r.uPaso < 1.2, centro: (r) => r.uPaso > 1.65 && r.uPaso < 1.85 && r.uFuerza > 0.99, der: (r) => r.uPaso > 2.3 && r.uFuerza > 0.5, entre: (r) => r.uFuerza === 0 }
    : null
  const hechos = new Set()
  for (let i = 0; i < PASOS; i++) {
    await p.evaluate(() => window.__paso(1))
    const r = await p.evaluate(() => window.__lectura())
    r.paso = i
    filas.push(r)
    if (objetivos) {
      for (const [k, f] of Object.entries(objetivos)) if (!hechos.has(k) && f(r)) { hechos.add(k); r.foto = k; await foto(k); }
    } else if (i % 12 === 0) { r.foto = `t${String(i).padStart(3, '0')}`; await foto(r.foto) }
  }
  salida.filas = filas
  // pass interval: the step where the strip (phone) or the nearest-pole z wraps (desktop), in steps of 0.05 s
  const picos = []
  if (ancho === '390') filas.forEach((r, i) => { if (i && r.uPaso < filas[i - 1].uPaso - 1) picos.push(i) }) // uPaso jumps back when the next pole takes over
  salida.saltos = picos
  salida.intervalo_s = picos.length > 1 ? +((picos.at(-1) - picos[0]) / (picos.length - 1) * 0.05).toFixed(3) : null
  // each pass = the strip's strength going 0 -> 1 -> 0; count passes and their spacing from uFuerza peaks (phone) or from the pole light that swaps (desktop)
  const pasadas = []
  filas.forEach((r, i) => { if (r.uFuerza > 0.99 && (!pasadas.length || i - pasadas.at(-1) > 20)) pasadas.push(i) })
  salida.pasadas_en_paso = pasadas
  salida.intervalo_pasadas_s = pasadas.length > 1 ? +((pasadas.at(-1) - pasadas[0]) / (pasadas.length - 1) * 0.05).toFixed(3) : null
  const dz = filas.slice(1).map((r, i) => (r.z - filas[i].z + info.periodo) % info.periodo).filter((x) => x < 5)
  salida.metros_por_paso = dz.length ? +(dz.reduce((a, b) => a + b, 0) / dz.length).toFixed(4) : null
  if (salida.metros_por_paso) salida.intervalo_por_z_s = +(64 / (salida.metros_por_paso / 0.05)).toFixed(3)
} else {
  // natural run: poll the fade, then keep sampling through one full pole spacing (64 m of travel) after the probe trips
  const { periodo } = await p.evaluate(() => fetch('/vivo/vivo.json').then((r) => r.json()))
  const linea = []
  let trip = null, recorrido = 0, antesZ = null
  const t0 = Date.now()
  for (;;) {
    const r = await p.evaluate(() => window.__lectura())
    r.ms = Date.now() - t0
    linea.push(r)
    if (trip === null && r.sondeo.includes('->')) { trip = linea.length - 1; antesZ = r.z; salida.antesFoto = r }
    if (trip !== null) {
      recorrido += (r.z - antesZ + periodo) % periodo; antesZ = r.z
      if (!salida.fotoDespues && (r.uFuerza === null ? r.luces.length > 0 && r.luces.every((l) => !l.visible) : r.uFuerza === 0 && r.uPaso > 1.5 && r.uPaso < 2.0) && r.ms - linea[trip].ms > 1000) {
        salida.fotoDespues = { antes: r }
        await foto('lento-despues')
        salida.fotoDespues.despues = await p.evaluate(() => window.__lectura())
      }
      if ((recorrido > 64 && salida.fotoDespues) || recorrido > 160) break
    }
    if (r.ms > 300000) break
    await p.waitForTimeout(100)
  }
  salida.linea = linea
  salida.disparo = trip
  const despues = linea.slice(trip ?? linea.length)
  salida.fuerza_max_despues = despues.length ? Math.max(...despues.slice(Math.ceil(0.7 * 1000 / 100)).map((r) => r.uFuerza ?? 0)) : null
  salida.paso_cruza_tablero = despues.some((r) => r.uPaso > 1 && r.uPaso < 2.5)
  salida.final = await p.evaluate(() => window.__lectura())
}
await c.close()
await nav.close()
writeFileSync(`${aqui}/barrido-${ancho}-${modo}.json`, JSON.stringify(salida, null, 1))
console.log(JSON.stringify({ ...salida, filas: salida.filas?.length, linea: salida.linea?.length }, null, 1))
