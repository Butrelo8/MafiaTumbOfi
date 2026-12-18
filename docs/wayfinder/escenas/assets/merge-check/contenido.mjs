#!/usr/bin/env node
// Ticket 36 on the live /escena/ page: each stop's content at 390 and 1440 (JPEG per stop), the rear-plate cue state, the console, and a
// second pass with a stubbed public/data/fechas.json (FAKE rows, only to show the list state; the shipped site has no such file).
//   node contenido.mjs <url> <390|1440>
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const [url, ancho = '1440'] = process.argv.slice(2)
const movil = ancho === '390'
const ctx = movil ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
const FAKE = { version: 1, actualizado: '2026-12-18T00:00:00-06:00', fuente: 'https://www.instagram.com/mafia_tumbada_oficial/', fechas: [
  { fecha: '2026-12-13', hora: '20:00', ciudad: 'FAKE pasada', post: 'https://www.instagram.com/p/fake0/' },
  { fecha: '2027-01-09', hora: '21:30', ciudad: 'FAKE Xalapa', estado: 'Veracruz', lugar: 'Foro de prueba', post: 'https://www.instagram.com/p/fake1/', boletos: 'https://example.com/boletos' },
  { fecha: '2027-01-23', hora: null, ciudad: 'FAKE Veracruz', estado: 'Veracruz', lugar: null, post: 'https://www.instagram.com/p/fake2/' } ] }
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const r = { ancho, paradas: {} }
for (const modo of ['real', 'fake']) {
  const contexto = await nav.newContext(ctx)
  await contexto.route('**/wa/**', (q) => q.fulfill({ status: 200, contentType: 'text/plain', body: 'wa stub' }))
  if (modo === 'fake') await contexto.route('**/data/fechas.json', (q) => q.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FAKE) }))
  const p = await contexto.newPage()
  const errores = [], respuestas = []
  p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text().slice(0, 200)) })
  p.on('pageerror', (e) => errores.push(String(e).slice(0, 200)))
  p.on('response', (x) => { if (x.url().includes('/data/fechas')) respuestas.push(x.status()); if (x.status() >= 400) (r.respuestas404 ??= []).push(x.status() + ' ' + x.url().replace(/^https?:\/\/[^/]+/, '')) })
  const espera = (js, arg) => p.waitForFunction(js, arg, { timeout: 600000, polling: 200 })
  const ir = (id) => p.evaluate((i) => document.getElementById(i).scrollIntoView(), id)
  await p.goto(url, { waitUntil: 'commit' })
  await espera(() => window.__vivo?.fases.exterior)
  const lista = modo === 'fake' ? [['gira', 2]] : [['cabina', 0], ['caja', 1], ['gira', 2], ['placa', 3]]
  for (const [id, prog] of lista) {
    await ir(id); if (id === 'caja') await espera(() => window.__vivo.fases.coches)
    await espera((n) => Math.abs(window.__vivo.estado().progreso - n) < 0.02, prog)
    await p.waitForTimeout(900)
    if (id === 'placa') {   // the cue needs the nav to mark the stop current plus its own 400 ms settle; software GL can delay both
      await espera(() => document.getElementById('p-placa').getAttribute('aria-current') === 'true')
      await p.waitForTimeout(movil ? 400 : 3000)
      if (movil) await p.waitForFunction(() => !document.getElementById('placa-cue').hidden, null, { timeout: 60000, polling: 100 }).catch(() => {})
    }
    await p.screenshot({ timeout: 240000, path: `${aqui}/${ancho}-36-${id}${modo === 'fake' ? '-fechas-FAKE' : ''}.jpg`, type: 'jpeg', quality: 92 })
    if (modo === 'real') r.paradas[id] = await p.evaluate((i) => {
      const s = document.getElementById(i), cue = document.getElementById('placa-cue')
      const enlaces = [...s.querySelectorAll('a')].map((a) => { const b = a.getBoundingClientRect(); return { t: a.textContent.trim().slice(0, 50), alto: Math.round(b.height), href: a.getAttribute('href').slice(0, 70) } })
      return { enlaces, cueOculto: cue.hidden, cueRect: cue.hidden ? null : (({ x, y, width, height }) => ({ x, y, width, height }))(cue.getBoundingClientRect()), vacioVisible: !document.getElementById('fechas-vacio').hidden,
        plazaPlaca: (() => { let pl; window.__vivo.escena.traverse((o) => { if (o.name === 'placa_whatsapp') pl = o }); if (!pl) return null
          const n = pl.getWorldPosition(pl.position.clone().set(0, 0, 0)).project(window.__vivo.cam); return [Math.round((n.x + 1) / 2 * innerWidth), Math.round((1 - n.y) / 2 * innerHeight)] })() }
    }, id)
  }
  if (modo === 'real' && movil) {   // the first tap on the plate removes the cue
    await p.evaluate(() => document.getElementById('placa-whatsapp').click()); await p.waitForTimeout(500)
    r.cueTrasToque = await p.evaluate(() => document.getElementById('placa-cue').hidden)
  }
  if (modo === 'real') r.fechasJson = respuestas
  else r.fake = { items: await p.evaluate(() => [...document.querySelectorAll('#fechas-lista li')].map((li) => li.innerText.replace(/\n/g, ' | '))), vacioOculto: await p.evaluate(() => document.getElementById('fechas-vacio').hidden), respuestas }
  r['errores_' + modo] = errores
  await contexto.close()
}
writeFileSync(`${aqui}/contenido-${ancho}.json`, JSON.stringify(r, null, 1))
console.log(JSON.stringify(r, null, 1))
await nav.close()
