#!/usr/bin/env node
// Ticket 44: assert the rider swap when entering stop 2, returning inside, and jumping there before the streamed cast loads.
// node docs/wayfinder/escenas/assets/44-windshield/verificar-direcciones.mjs http://127.0.0.1:<port>/escena/
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'

const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const [url] = process.argv.slice(2)
if (!url) throw new Error('usage: node verificar-direcciones.mjs <url>')
const timeout = { timeout: 240000, polling: 100 }
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

async function atStop(page, stop) {
  await page.evaluate((i) => {
    const section = document.querySelectorAll('main section')[i]
    window.scrollTo(0, section.offsetTop)
  }, stop)
  await page.waitForFunction((i) => {
    const state = window.__vivo?.estado()
    return state && state.actual === i && state.reposo && Math.abs(state.progreso - i) < 0.001
  }, stop, timeout)
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}

async function people(page) {
  return page.evaluate(() => {
    const body = [], decals = []
    window.__vivo.escena.traverse((o) => {
      if (!o.isMesh || !/^[a-z]+_v5/.test(o.name)) return
      const row = { name: o.name, material: o.material.uuid, type: o.material.type, visible: o.visible, mapped: !!o.material.map }
      ;(o.name.includes('_decal_') ? decals : body).push(row)
    })
    return { body, decals }
  })
}

async function activeSilhouettes(page, label) {
  const state = await page.evaluate(() => {
    const body = [], decals = []
    window.__vivo.escena.traverse((o) => {
      if (!o.isMesh || !/^[a-z]+_v5/.test(o.name)) return
      const c = o.material.color
      const hex = c?.getHexString?.() ?? ''
      const rgb = hex ? [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) : null
      const luma = rgb ? 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] : Infinity
      const row = { name: o.name, type: o.material.type, mapped: !!o.material.map, visible: o.visible, hex, luma }
      ;(o.name.includes('_decal_') ? decals : body).push(row)
    })
    return { body, decals }
  })
  assert.ok(state.body.length >= 4, `${label}: found the four riders`)
  assert.ok(state.body.every((p) => p.type === 'MeshMatcapMaterial' && !p.mapped && p.visible), `${label}: all rider bodies use untextured silhouettes`)
  assert.ok(state.decals.every((p) => !p.visible), `${label}: rider text decals are hidden through the glass`)
  assert.ok(Math.max(...state.body.map((p) => p.luma)) <= 80, `${label}: rider silhouettes are dark (max luma ${Math.max(...state.body.map((p) => p.luma)).toFixed(1)})`)
  console.log(`PASS ${label}: ${state.body.length} dark untextured bodies; ${state.decals.length} decals hidden; colours ${[...new Set(state.body.map((p) => p.hex))].join(', ')}`)
}

async function restored(page, originals, label) {
  const now = await people(page)
  assert.deepEqual(now, originals, `${label}: original rider materials and visibility are restored`)
  console.log(`PASS ${label}: ${now.body.length} original body materials and ${now.decals.length} decals restored`)
}

const normalContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const normal = await normalContext.newPage()
normal.setDefaultTimeout(timeout.timeout)
normal.on('pageerror', (error) => { throw error })
await normal.goto(`${url}?f=0`, { waitUntil: 'domcontentloaded' })
await normal.waitForFunction(() => window.__vivo?.ttff > 0, null, timeout)
await normal.waitForFunction(() => window.__vivo.estado().listo.reparto === 'listo', null, timeout)
const originals = await people(normal)
await atStop(normal, 1)
await activeSilhouettes(normal, 'forward stop 1 → stop 2')
await atStop(normal, 0)
await restored(normal, originals, 'reverse stop 2 → stop 1')
await browser.close()

const coldBrowser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const coldContext = await coldBrowser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
const cold = await coldContext.newPage()
cold.setDefaultTimeout(timeout.timeout)
cold.on('pageerror', (error) => { throw error })
let releaseCast
const heldCast = new Promise((resolve) => { releaseCast = resolve })
let castRequestedResolve
const castRequested = new Promise((resolve) => { castRequestedResolve = resolve })
await cold.route('**/vivo/reparto.glb', async (route) => { castRequestedResolve(); await heldCast; await route.continue() })
await cold.goto(`${url}?f=0`, { waitUntil: 'domcontentloaded' })
await cold.waitForFunction(() => window.__vivo?.ttff > 0, null, timeout)
await cold.evaluate(() => { const section = document.querySelectorAll('main section')[1]; window.scrollTo(0, section.offsetTop) })
await castRequested
const heldState = await cold.evaluate(() => window.__vivo.estado())
const jumpedBeforeCast = await cold.evaluate(() => ({ y: window.scrollY, stop2: document.querySelectorAll('main section')[1].offsetTop }))
assert.ok(jumpedBeforeCast.y >= jumpedBeforeCast.stop2 - 1, 'cold page jumps to stop 2 while the cast GLB is held')
assert.equal(heldState.listo.reparto, 'curso', 'cold stop 2 waits on the held cast')
assert.ok(heldState.progreso < 1, 'cold stop 2 does not settle before its cast attaches')
console.log('PASS cold direct jump: stop 2 reached before the held cast attaches')
releaseCast()
await atStop(cold, 1)
await activeSilhouettes(cold, 'cold direct jump to stop 2')
await atStop(cold, 0)
const afterColdReturn = await people(cold)
assert.equal(afterColdReturn.body.length, 4, 'cold return: all four riders are present')
assert.ok(afterColdReturn.body.every((p) => p.type !== 'MeshMatcapMaterial' && p.mapped && p.visible), 'cold return: original textured body materials are back')
assert.ok(afterColdReturn.decals.every((p) => p.visible), 'cold return: original decal visibility is back')
console.log(`PASS cold return inside: ${afterColdReturn.body.length} textured original materials and ${afterColdReturn.decals.length} decals restored`)
await coldBrowser.close()
