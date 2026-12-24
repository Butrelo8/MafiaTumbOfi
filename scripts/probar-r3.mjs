// Capture the four stops at phone and desktop sizes; exercise the rear camera move and streamed failures.
// node scripts/probar-r3.mjs <url> [output directory]
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const [url, out = 'tmp/vivo/19-r3/fixes'] = process.argv.slice(2)
if (!url) throw new Error('usage: node scripts/probar-r3.mjs <url> [output directory]')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errors = []
/** For a check that holds a file on purpose: the page's own limit on waiting for it (6 s) is moved out of the way. */
const sinLimiteDeEspera = (context) => context.addInitScript(() => { const nativo = window.setTimeout; window.setTimeout = (f, ms, ...a) => nativo(f, ms === 6000 ? 600000 : ms, ...a) })
const timeouts = { timeout: 240000, polling: 100 }
const MOTEADO_MANOS = 0.045 // the hands: 0.007-0.040 evened, 0.072 / 0.054 / 0.045 (three riders) as baked
const MOTEADO = 0.035 // face light unevenness (moteado): 0.011-0.022 on the evened bake, 0.056-0.069 on the old one for three of the four riders

async function pageAt(width, routes, waitForScene = true) {
  const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 900 : 844 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  page.setDefaultTimeout(240000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('popup', (popup) => popup.close())
  await page.route('**/wa/**', (r) => r.abort())
  if (routes) await routes(page)
  await page.goto(`${url}?f=0`, { waitUntil: 'domcontentloaded' })
  await page.addStyleTag({ content: `
    [id^="banda-"], [class^="banda-"], [class*=" banda-"], [data-corte], .corte,
    .ev-banda video, .ev-banda picture, .ev-banda img, #maestros img, .maestros img {
      visibility: hidden !important;
    }
  ` })
  if (waitForScene) await page.waitForFunction(() => window.__vivo?.ttff > 0, null, timeouts)
  return { context, page }
}

async function scrollTo(page, p) {
  await page.evaluate((p) => {
    const s = document.querySelectorAll('main section'), i = Math.min(Math.floor(p), s.length - 2)
    window.scrollTo(0, Math.round(s[i].offsetTop + (p - i) * (s[i + 1].offsetTop - s[i].offsetTop)))
  }, p)
}

async function go(page, p) {
  await scrollTo(page, p)
  await page.waitForFunction((p) => {
    const s = window.__vivo?.estado()
    return s && Math.abs(s.objetivo - p) < 0.01 && Math.abs(s.progreso - s.objetivo) < 0.001
  }, p, timeouts)
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  return page.evaluate(() => window.__vivo.estado())
}

async function ready(page) {
  await page.waitForFunction(() => getComputedStyle(document.getElementById('lienzo')).opacity === '1', null, timeouts)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
}

async function framing() {
  const widths = process.env.R3_WIDTH ? [Number(process.env.R3_WIDTH)] : [360, 390, 1440]
  const stops = process.env.R3_STOP ? [Number(process.env.R3_STOP) - 1] : [0, 1, 2, 3]
  for (const width of widths) {
    const { context, page } = await pageAt(width)
    await ready(page)
    // the key's face covers its lip even when the label is narrower than the links under it (short song title, narrow local font)
    const tecla = await page.evaluate(() => {
      const boton = document.querySelector('#cabina .boton'), et = boton.querySelector('.et'), texto = et.textContent
      et.textContent = 'X'
      const medida = { boton: boton.getBoundingClientRect().width, tapa: boton.querySelector('.tapa').getBoundingClientRect().width }
      et.textContent = texto
      return medida
    })
    assert.ok(tecla.boton - tecla.tapa < 1, `${width}: the Spotify key shows its lip beside the face: ${JSON.stringify(tecla)}`)
    let sweepDistance
    if (!process.env.R3_STOP && width === widths[0]) {
      const geom = readFileSync(new URL('./geom-segmento.mjs', import.meta.url), 'utf8').replace('export { segTri }', '')
      await page.addScriptTag({ content: `${geom};window.segTri=segTri;` })
    }
    const selected = []
    for (const i of stops) {
      const state = await go(page, i)
      selected[i] = state
      assert.equal(state.actual, i, `${width}: stop ${i + 1}`)
      if (i === 0) {
        await page.waitForFunction(() => window.__vivo.escena.getObjectByName('pantalla-release')?.parent, null, timeouts)
        const cover = await page.evaluate(() => {
          const card = window.__vivo.escena.getObjectByName('pantalla-release')
          const view = window.__vivo.cam.view
          return { triangles: card.parent.geometry.index.count / 3, offset: view?.enabled ? view.offsetY : null }
        })
        assert.equal(cover.triangles, width < 600 ? 196 : 191, `${width}: cover patch fits the baked glass at ${width}px`)
        assert.ok(cover.offset < 0, `${width}: opening camera shifts the cover below the controls`)
      }
      if (width < 600) {
        const layout = await page.evaluate(() => {
          const nav = document.querySelector('#escenas'), buttons = [...nav.querySelectorAll('button')]
          const navBox = nav.getBoundingClientRect()
          return {
            navWidth: nav.clientWidth, navScrollWidth: nav.scrollWidth,
            pageWidth: document.documentElement.scrollWidth,
            buttons: buttons.map((b) => ({ left: b.getBoundingClientRect().left, right: b.getBoundingClientRect().right,
              height: b.clientHeight, scrollHeight: b.scrollHeight, scrollWidth: b.scrollWidth })),
            navLeft: navBox.left, navRight: navBox.right,
            compact: ['cabina', 'banda', 'caja'].map((id) => document.querySelector(`#${id} .cuerpo`).getBoundingClientRect().height),
            redes: document.querySelector('#caja .redes').getBoundingClientRect().toJSON(),
            anchos: [...document.querySelectorAll('main section .cuerpo, main section .encabezado-parada')].map((e) => Math.round(e.getBoundingClientRect().width)),
            redesArriba: document.querySelector('#caja .encabezado-parada').getBoundingClientRect().top - document.querySelector('#caja').getBoundingClientRect().top,
            redesSkip: document.querySelector('#caja .salto').getBoundingClientRect().toJSON(),
          }
        })
        assert.ok(layout.navScrollWidth <= layout.navWidth, `${width}: tab bar clips horizontally`)
        assert.ok(layout.pageWidth <= width, `${width}: page has horizontal overflow`)
        assert.ok(layout.buttons.every((b) => b.left >= layout.navLeft && b.right <= layout.navRight && b.scrollHeight <= b.height + 1 && b.scrollWidth <= b.right - b.left + 1), `${width}: tab label is clipped`)
        assert.ok(layout.compact.every((h) => h <= 132), `${width}: stop copy panel is too tall: ${layout.compact}`)
        assert.ok(layout.anchos.every((w) => Math.abs(w - (width - 32)) <= 1), `${width}: the copy panels differ in width: ${layout.anchos}`)
        assert.ok(layout.redesArriba >= 844 * 0.25 && layout.redes.height <= 56,
          `${width}: social panel must start under the arch sign and stay one row: ${layout.redesArriba.toFixed(0)} ${JSON.stringify(layout.redes)}`)
        assert.ok(layout.redesSkip.left >= width * 0.55 && layout.redesSkip.right <= width - 12,
          `${width}: skip link must sit to the right of the sign: ${JSON.stringify(layout.redesSkip)}`)
      }
      if (i === 2) {
        await page.waitForFunction(() => window.__vivo.estado().listo.camino === 'listo', null, timeouts)
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      }
      await page.screenshot({ path: `${out}/${width}-stop${i + 1}.png`, timeout: 240000 })
    }

    if (!process.env.R3_STOP) {
      const sweep = width === widths[0] ? await page.evaluate(([a, b]) => {
        const root = window.__vivo.escena.getObjectByName('camion')
        root.updateWorldMatrix(true, true)
        let best = { distance: Infinity, mesh: '' }, triangles = 0
        const lo = [0, 1, 2].map((i) => Math.min(a[i], b[i])), hi = [0, 1, 2].map((i) => Math.max(a[i], b[i]))
        const va = [], vb = [], vc = []
        root.traverse((o) => {
          if (!o.isMesh) return
          if (o.isSkinnedMesh) o.skeleton.update()
          const pos = o.geometry.attributes.position, idx = o.geometry.index, out = new o.position.constructor()
          const total = idx ? idx.count : pos.count
          for (let k = 0; k + 2 < total; k += 3) {
            const ids = [idx ? idx.getX(k) : k, idx ? idx.getX(k + 1) : k + 1, idx ? idx.getX(k + 2) : k + 2]
            for (const [j, points] of [va, vb, vc].entries()) {
              if (o.isSkinnedMesh) o.getVertexPosition(ids[j], out)
              else out.fromBufferAttribute(pos, ids[j])
              out.applyMatrix4(o.matrixWorld)
              points[0] = out.x; points[1] = out.y; points[2] = out.z
            }
            const tlo = [0, 1, 2].map((i) => Math.min(va[i], vb[i], vc[i]))
            const thi = [0, 1, 2].map((i) => Math.max(va[i], vb[i], vc[i]))
            const sep = Math.hypot(...[0, 1, 2].map((i) => Math.max(0, lo[i] - thi[i], tlo[i] - hi[i])))
            if (sep >= best.distance) continue
            const distance = window.segTri(a, b, { a: va, b: vb, c: vc }).d
            triangles++
            if (distance < best.distance) best = { distance, mesh: o.name }
          }
        })
        return { ...best, triangles }
      }, [selected[2].cam, selected[3].cam]) : undefined
      if (sweep) {
        assert.ok(sweep.triangles > 0 && sweep.distance > 0.1, `${width}: roof-to-rear camera sweep reaches the body or cargo: ${JSON.stringify(sweep)}`)
        sweepDistance = sweep.distance
      }
      for (const p of [2.1, 2.49, 2.51, 2.9]) {
        const state = await go(page, p)
        assert.equal(state.actual, Math.round(p), `${width}: move state ${p}`)
        assert.equal(state.reposo, false, `${width}: rear leg should move at ${p}`)
      }
      for (const p of [1.51, 1.49, 0.51, 0.49, 0]) {
        const state = await go(page, p)
        assert.equal(state.actual, Math.round(p), `${width}: cut state ${p}`)
        assert.equal(state.reposo, true, `${width}: camera leg ${p} must remain a cut`)
        const offset = await page.evaluate(() => window.__vivo.cam.view?.enabled ?? false)
        assert.equal(offset, p < 0.5, `${width}: opening view offset clears and returns at ${p}`)
      }
    }
    console.log(`${width}: captured stops ${stops.map((i) => i + 1).join(', ')}${process.env.R3_STOP ? '' : `; rear move${sweepDistance === undefined ? ' checked' : ` swept clear by ${sweepDistance.toFixed(3)}m`}`}`)
    await context.close()
  }
}

async function portada() {
  // on a short phone the opening card sits above the copy before it is moved: it must still land under it
  if (!process.env.R3_STOP) {
    const corto = await pageAt(375)
    await corto.page.setViewportSize({ width: 375, height: 548 })
    await ready(corto.page)
    await corto.page.waitForFunction(() => window.__vivo.escena.getObjectByName('pantalla-release')?.parent, null, timeouts)
    const hueco = await corto.page.evaluate(() => {
      const card = window.__vivo.escena.getObjectByName('pantalla-release'), pos = card.geometry.attributes.position
      const y = Array.from({ length: pos.count }, (_, i) => (1 - card.localToWorld(new window.__vivo.cam.position.constructor().fromBufferAttribute(pos, i)).project(window.__vivo.cam).y) * innerHeight / 2)
      return Math.min(...y) - document.querySelector('#cabina .cuerpo').getBoundingClientRect().bottom
    })
    assert.ok(hueco >= 4, `375x548: the cover sits under the copy panel, ${hueco.toFixed(0)} px from its bottom`)
    // Safari resizes mid-scroll (its toolbar): the pinned stop 1 copy must not move the card's place
    const lugares = await corto.page.evaluate(async () => {
      const lugar = () => window.__vivo.cam.view?.enabled ? window.__vivo.cam.view.offsetY : 0
      const reposo = lugar()
      scrollTo(0, 40)
      dispatchEvent(new Event('resize'))
      const corrido = lugar()
      scrollTo(0, 0)
      return [reposo, corrido]
    })
    assert.ok(Math.abs(lugares[0] - lugares[1]) <= 1, `375x548: a resize mid-scroll moves the card: ${lugares}`)
    await corto.context.close()
  }

  // The cover may finish after the viewer scrolls away from stop 1; it must still fit the original glass.
  let releaseCover, requestedCover
  const coverHold = new Promise((r) => { releaseCover = r })
  const coverRequested = new Promise((r) => { requestedCover = r })
  const delayedCover = await pageAt(390, async (pg) => { await sinLimiteDeEspera(pg.context()); await pg.route('**/music/putifresa.webp', async (r) => { requestedCover(); await coverHold; await r.continue() }) })
  await coverRequested
  // at stop 1 the canvas waits for the cover: the still stays up, not a scene framed differently
  assert.equal(await delayedCover.page.evaluate(() => document.getElementById('lienzo').classList.contains('listo')), false)
  assert.equal(await delayedCover.page.evaluate(() => !!window.__vivo.escena.getObjectByName('pantalla-release')), false)
  await go(delayedCover.page, 0.49)
  releaseCover()
  await delayedCover.page.waitForFunction(() => window.__vivo.escena.getObjectByName('pantalla-release')?.parent, null, timeouts)
  await ready(delayedCover.page)
  const late = await delayedCover.page.evaluate(() => {
    const card = window.__vivo.escena.getObjectByName('pantalla-release')
    return { triangles: card.parent.geometry.index.count / 3, offset: window.__vivo.cam.view?.enabled ?? false }
  })
  assert.equal(late.triangles, 196, 'delayed phone cover uses the usable baked patch')
  assert.equal(late.offset, true, 'a cover that loads while stop 1 is still active gets the same rest offset')
  await go(delayedCover.page, 0)
  await delayedCover.page.setViewportSize({ width: 844, height: 390 })
  await delayedCover.page.waitForFunction(() => Math.abs(window.__vivo.cam.aspect - 844 / 390) < 0.001, null, timeouts)
  await delayedCover.page.setViewportSize({ width: 390, height: 844 })
  await delayedCover.page.waitForFunction(() => Math.abs(window.__vivo.cam.aspect - 390 / 844) < 0.001, null, timeouts)
  assert.ok(await delayedCover.page.evaluate(() => window.__vivo.cam.view.offsetY < 0), 'return and rotation recalculate the opening offset')
  await go(delayedCover.page, 0.49)
  assert.equal(await delayedCover.page.evaluate(() => window.__vivo.cam.view?.enabled ?? false), true, 'the offset holds while stop 1 is active (no camera jump on scroll)')
  await go(delayedCover.page, 0)
  assert.ok(await delayedCover.page.evaluate(() => window.__vivo.cam.view?.offsetY < 0), 'returning to stop 1 reapplies the offset')
  await delayedCover.context.close()
  console.log('console cover: delayed load, return, rotation and steady offset passed')
}

async function injection() {
  await portada()

  // Hold the first GLB: readable HTML and native nav must paint before the 3D scene.
  let releaseOpening, requestedOpening
  const openingHold = new Promise((r) => { releaseOpening = r })
  const openingRequested = new Promise((r) => { requestedOpening = r })
  const opening = await pageAt(390, (pg) => pg.route('**/vivo/parada-cabina.glb', async (r) => { requestedOpening(); await openingHold; await r.continue() }), false)
  await openingRequested
  assert.ok(await opening.page.locator('h1').isVisible())
  assert.ok(await opening.page.locator('#escenas button').count() === 4)
  assert.equal(await opening.page.evaluate(() => window.__vivo), undefined)
  releaseOpening()
  await opening.page.waitForFunction(() => window.__vivo?.ttff > 0, null, timeouts)
  await opening.context.close()

  // A held cast keeps the last complete stop until it is attached; a held road keeps the roof stop.
  for (const [name, pattern, destination, heldStop] of [
    ['cast', '**/vivo/reparto.glb', 1, 0], ['road', '**/vivo/coche_*.glb', 3, 2],
  ]) {
    let release, requested
    const hold = new Promise((r) => { release = r })
    const asked = new Promise((r) => { requested = r })
    const { context, page } = await pageAt(390, (pg) => pg.route(pattern, async (r) => { requested(); await hold; await r.continue() }))
    if (name === 'road') await go(page, 2)
    await scrollTo(page, destination)
    await requested
    await page.waitForTimeout(400)
    const waiting = await page.evaluate(() => window.__vivo.estado())
    assert.equal(waiting.progreso, heldStop, `${name}: last complete stop holds while the request is pending`)
    release()
    await page.waitForFunction((destination) => Math.abs(window.__vivo.estado().progreso - destination) < 0.001, destination, timeouts)
    await context.close()
  }

  // Failed exterior and road assets do not advance the rail or retry once per frame.
  for (const [name, pattern, destination, key, previous, priorButton, targetButton] of [
    ['exterior', '**/vivo/parada-carroceria.glb', 1, 'exterior', 0, 'cabina', 'banda'],
    ['road', '**/vivo/coche_*.glb', 3, 'camino', 2, 'caja', 'gira'],
  ]) {
    let requests = 0, fail = true
    const { context, page } = await pageAt(390, (pg) => pg.route(pattern, (r) => { requests++; fail ? r.abort() : r.continue() }))
    // The exterior is preloaded from the opening. Let that first failure settle before entering stop 2,
    // which deliberately retries failed resources on navigation; the hold below then checks frame retries.
    if (name === 'exterior') await page.waitForFunction((key) => window.__vivo.estado().listo[key] === 'fallo', key, timeouts)
    if (name === 'road') await go(page, 2)
    else await scrollTo(page, destination)
    // the retry on navigation starts with the next frame: until then the state is still the first failure's
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await page.waitForFunction((key) => window.__vivo.estado().listo[key] === 'fallo', key, timeouts)
    const initial = requests
    await page.waitForTimeout(1200)
    const state = await page.evaluate(() => window.__vivo.estado())
    assert.equal(state.progreso, previous, `${name}: failed request keeps prior stop`)
    assert.equal(requests, initial, `${name}: no per-frame retry`)
    fail = false
    await page.locator(`#p-${priorButton}`).click()
    await page.locator(`#p-${targetButton}`).click()
    await page.waitForFunction((key) => window.__vivo.estado().listo[key] === 'listo', key, timeouts)
    await page.waitForFunction((destination) => Math.abs(window.__vivo.estado().progreso - destination) < 0.001, destination, timeouts)
    assert.ok(requests > initial, `${name}: explicit navigation retries the failed request`)
    await context.close()
  }

  // A missing cast bake fails before the large cast GLB is requested.
  let bakes = 0, casts = 0, missingBake = true
  const missing = await pageAt(390, async (pg) => {
    pg.on('request', (r) => { if (/\/vivo\/reparto\.glb/.test(r.url())) casts++ })
    await pg.route('**/vivo/cabina-horno-reparto-p.bin', (r) => { bakes++; missingBake ? r.fulfill({ status: 404, body: 'missing' }) : r.continue() })
  })
  await scrollTo(missing.page, 1)
  await missing.page.waitForFunction(() => window.__vivo.estado().listo.reparto === 'fallo', null, timeouts)
  assert.ok(bakes > 0, 'missing cast bake was requested')
  assert.equal(casts, 0, 'cast GLB stays behind the failed bake')
  // the cast is the one part the scene moves on without
  await missing.page.waitForFunction(() => window.__vivo.estado().progreso === 1, null, timeouts)
  missingBake = false
  await missing.page.locator('#p-cabina').click()
  await missing.page.locator('#p-banda').click()
  await missing.page.waitForFunction(() => window.__vivo.estado().listo.reparto === 'listo', null, timeouts)
  assert.ok(casts > 0, 'cast request resumes after the bake returns')
  await missing.context.close()
  console.log('failure injections: opening, held cast/road, failed exterior/road, missing cast bake passed')
}

/** The car credit stays readable and clear of every control, at rest on each stop (phones hide it). */
async function credito() {
  const fuera = []
  for (const [width, height] of [[1440, 900], [1440, 700], [1024, 768]]) {
    const { context, page } = await pageAt(width)
    await page.setViewportSize({ width, height })
    await ready(page)
    for (let i = 0; i < 4; i++) {
      await go(page, i)
      const choques = await page.evaluate(() => {
        const c = document.getElementById('creditos').getBoundingClientRect()
        if (!c.width || c.left < 0 || c.top < 0 || c.right > innerWidth || c.bottom > innerHeight) return ['credit off screen']
        return [...document.querySelectorAll('h1, h2, a, button, .cuerpo')].filter((e) => {
          const r = e.getBoundingClientRect()
          return r.width && r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top
        }).map((e) => e.textContent.trim().slice(0, 30))
      })
      if (choques.length) fuera.push(`${width}x${height} stop ${i + 1}: ${choques.join(', ')}`)
    }
    await context.close()
  }
  assert.deepEqual(fuera, [], 'the car credit overlaps a control')
  console.log('car credit: clear of every control at 1440x900, 1440x700 and 1024x768')
}

/** A phone draws at its own DPR (3 here), keeps it under a 30 fps cap and steps down one notch only when slower than that. The frame
 * timestamps are made up (`paso` ms apart), so the answer does not depend on how fast this machine renders. A desktop keeps its
 * bloom under the same cap. */
async function resolucion() {
  const abrir = async (paso, escritorio) => {
    const context = await browser.newContext(escritorio
      ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }
      : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
    await context.addInitScript((paso) => {
      const nativo = window.requestAnimationFrame.bind(window)
      let reloj = 0, cuadro = -1
      window.requestAnimationFrame = (cb) => nativo((t) => {
        if (t !== cuadro) { cuadro = t; reloj = reloj ? reloj + paso : performance.now() }
        cb(reloj)
      })
    }, paso)
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(url, { waitUntil: 'domcontentloaded' }) // no ?f: it turns the probe off
    await page.waitForFunction(() => window.__vivo?.sondeo, null, { timeout: 900000, polling: 200 })
    const medido = await page.evaluate(() => ({ dpr: window.__vivo.dpr, ancho: document.getElementById('lienzo').width, bloom: window.__vivo.bloom, sondeo: window.__vivo.sondeo }))
    await context.close()
    return medido
  }
  const capado = await abrir(1000 / 30)
  assert.equal(capado.dpr, 3, `a 30 fps cap is not a slow GPU: ${JSON.stringify(capado)}`)
  assert.equal(capado.ancho, 1170, `the phone canvas has the screen's pixels: ${JSON.stringify(capado)}`)
  const lento = await abrir(50)
  assert.equal(lento.dpr, 2, `a slow phone steps down one notch: ${JSON.stringify(lento)}`)
  const mac = await abrir(1000 / 30, true)
  assert.ok(mac.bloom && mac.dpr === 1.5, `a 30 fps cap costs a desktop nothing: ${JSON.stringify(mac)}`)
  const viejo = await abrir(50, true)
  assert.ok(!viejo.bloom && /sin bloom/.test(viejo.sondeo), `a slow desktop drops the bloom first: ${JSON.stringify(viejo)}`)
  console.log('frame probe: a 30 fps cap changes nothing on a phone or a desktop; at 20 fps the phone steps one notch, the desktop drops bloom')
}

/** What the viewer sees when the canvas appears sits where the still under it does (framing and ride) and has its
 * reflections. The cover sets stop 1's view offset and the HDR lights the metal; both arrive after the first frame. */
async function entrada() {
  for (const [width, height, movil] of [[390, 844, true], [1440, 900, false]]) {
    const abrir = async (query, portada, hdr, exterior, sinLimite) => {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: movil, hasTouch: movil })
      if (sinLimite) await sinLimiteDeEspera(context)
      await context.addInitScript(() => {
        window.__visibles = []
        // the hanging strawberry, by its textured material: how many copies the scene holds
        window.__fresas = () => { let n = 0; window.__vivo.escena.traverse((o) => { if (o.material?.name?.startsWith('tripo_material_1f145cae')) n++ }); return n }
        // where the screen's middle lands, as drawn by the last frame (null before the cover is in place)
        window.__pantalla = () => {
          const v = window.__vivo, r = v?.escena.getObjectByName('pantalla-release')
          if (!r?.parent) return null
          r.geometry.computeBoundingSphere()
          const p = r.localToWorld(r.geometry.boundingSphere.center.clone()).project(v.cam)
          return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]
        }
        const mirar = (t) => {
          if (document.getElementById('lienzo')?.classList.contains('listo') && window.__vivo && window.__visibles.length < 200) window.__visibles.push({ t, en: window.__pantalla(), reflejos: window.__vivo.escena.environment?.name === 'noche', fresas: window.__fresas() })
          requestAnimationFrame(mirar)
        }
        requestAnimationFrame(mirar)
      })
      const page = await context.newPage()
      page.setDefaultTimeout(240000)
      page.on('pageerror', (error) => errors.push(error.message))
      if (portada) await page.route('**/music/putifresa.webp', portada)
      if (hdr) await page.route('**/vivo/*.hdr', hdr)
      if (exterior) await page.route('**/vivo/parada-carroceria.glb', exterior)
      await page.goto(`${url}${query}`, { waitUntil: 'domcontentloaded' })
      await page.waitForFunction(() => window.__vivo?.ttff > 0, null, timeouts)
      return { context, page }
    }
    const visible = (page) => page.evaluate(() => document.getElementById('lienzo').classList.contains('listo'))
    const quieto = await abrir('?f=0')
    await quieto.page.waitForFunction(() => window.__vivo.escena.getObjectByName('pantalla-release')?.parent, null, timeouts)
    await ready(quieto.page)
    const final = await quieto.page.evaluate(() => ({ en: window.__pantalla(), desfase: window.__vivo.cam.view?.offsetY ?? 0 }))
    await quieto.context.close()
    assert.ok(Math.abs(final.desfase) > 4, `${width}: stop 1 has a view offset to get wrong (${final.desfase})`)

    // driving (no ?f), the HDR held back: the canvas waits for it, then shows framed like the still and rides off gently
    let soltar, soltarFuera
    const retenido = new Promise((ok) => { soltar = ok }), fuera = new Promise((ok) => { soltarFuera = ok })
    const vivo = await abrir('', undefined, async (r) => { await retenido; await r.continue() }, async (r) => { await fuera; await r.continue() }, true)
    await vivo.page.waitForFunction(() => window.__vivo.escena.getObjectByName('pantalla-release')?.parent, null, timeouts)
    await vivo.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))
    assert.equal(await visible(vivo.page), false, `${width}: the canvas shows before its reflections`)
    soltar()
    await vivo.page.waitForFunction(() => window.__visibles.length > 1 && window.__visibles.at(-1).t - window.__visibles[0].t > 500, null, timeouts)
    const visibles = await vivo.page.evaluate(() => window.__visibles)
    const lejos = (v) => Math.hypot(v.en[0] - final.en[0], v.en[1] - final.en[1])
    assert.ok(visibles.every((v) => v.reflejos), `${width}: the canvas shows before its reflections`)
    const peor = Math.max(...visibles.filter((v) => v.t - visibles[0].t <= 500).map(lejos))
    assert.ok(peor <= 4, `${width}: the first visible frames sit ${peor.toFixed(1)} px off the still (first one ${lejos(visibles[0]).toFixed(1)} px)`)
    // the strawberry is there before the exterior that also carries it, and there is one of it after
    assert.ok(visibles.every((v) => v.fresas === 1), `${width}: the strawberry is missing from the first frames (${visibles[0].fresas})`)
    // the ride does come in
    await vivo.page.waitForFunction(() => Math.abs(window.__vivo.escena.getObjectByName('camion').position.y) > 0.006, null, timeouts)
    soltarFuera()
    await vivo.page.waitForFunction(() => window.__vivo.estado().listo.exterior === 'listo', null, timeouts)
    assert.equal(await vivo.page.evaluate(() => window.__fresas()), 1, `${width}: one strawberry once the exterior is in`)
    await vivo.context.close()

    const desfase = (page) => page.evaluate(() => window.__vivo.cam.view?.enabled ? window.__vivo.cam.view.offsetY : 0)
    // files that never settle, at stop 1: the scene shows anyway, within the page's limit
    const nunca = await abrir('', () => {}, () => {})
    await nunca.page.waitForFunction(() => document.getElementById('lienzo').classList.contains('listo'), null, { timeout: 60000, polling: 200 })
    assert.ok(await nunca.page.evaluate(() => !!window.__vivo.escena.environment), `${width}: an HDR that never answers leaves the truck unlit`)
    assert.ok(Math.abs(await desfase(nunca.page) - final.desfase) <= 1, `${width}: the scene shown at the limit is framed like the still`)
    await nunca.context.close()

    // no cover and no HDR, or a cover that never comes while the viewer is elsewhere: the scene still shows, framed the same
    const sin = await abrir('?f=0', (r) => r.abort(), (r) => r.abort())
    await ready(sin.page)
    assert.ok(Math.abs(await desfase(sin.page) - final.desfase) <= 1, `${width}: a missing cover leaves the framing uncorrected (${await desfase(sin.page)} for ${final.desfase})`)
    await sin.context.close()
    const colgada = await abrir('?f=0', () => {})
    await scrollTo(colgada.page, 1)
    await ready(colgada.page)
    await colgada.context.close()
  }
  console.log('first visible frames: on the still (framing, ride, reflections) at 390 and 1440; a missing or stalled file does not hide the scene')
}

/** In the page, before anything runs: the frame clock stops once the scene starts, so the world stays where the dash sweep is on (the
 * pole 8 m ahead) while timers and fades run as usual; `__tablero` follows the dash sweep's strength as uploaded to the GPU (`__barrido`
 * keeps each upload with its time, `__visibleDesde` when the canvas appeared), and `__textos` records what the screen card is drawn with. */
function espiar() {
  const nativo = window.requestAnimationFrame.bind(window)
  let reloj = 0
  window.requestAnimationFrame = (cb) => nativo((t) => cb(window.__vivo ? (reloj ||= t) : t))
  const P = WebGL2RenderingContext.prototype, fuentes = new WeakMap(), tableros = new WeakSet(), sitios = new WeakSet()
  const envolver = (nombre, hacer) => { const o = P[nombre]; P[nombre] = function (...a) { return hacer.call(this, o, ...a) } }
  envolver('shaderSource', function (o, sombra, texto) { fuentes.set(sombra, texto); return o.call(this, sombra, texto) })
  envolver('attachShader', function (o, programa, sombra) { if (fuentes.get(sombra)?.includes('vBarrido')) tableros.add(programa); return o.call(this, programa, sombra) })
  envolver('getUniformLocation', function (o, programa, nombre) { const sitio = o.call(this, programa, nombre); if (sitio && nombre === 'uFuerza' && tableros.has(programa)) sitios.add(sitio); return sitio })
  window.__barrido = []
  envolver('uniform1f', function (o, sitio, v) { if (sitios.has(sitio)) { window.__tablero = v; if (window.__barrido.length < 2000) window.__barrido.push([performance.now(), v]) } return o.call(this, sitio, v) })
  new MutationObserver((_, ojo) => { if (document.getElementById('lienzo')?.classList.contains('listo')) { window.__visibleDesde = performance.now(); ojo.disconnect() } }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] })
  window.__textos = []
  const escribir = CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText = function (texto, ...a) {
    window.__textos.push({ texto, letra: this.font, cargada: document.fonts.check(this.font, texto) })
    return escribir.call(this, texto, ...a)
  }
}

/** How uneven the stored light is over the riders' face and hand skin: each sampled vertex against its neighbours' mean, in gamma space,
 * over the mean of all, apart for faces and hands. Phone only (a desktop lights the cast live). */
function moteado() {
  const esPiel = (r, g, b) => { const max = Math.max(r, g, b), min = Math.min(r, g, b); return r === max && max > 100 && (max - min) / max > 0.18 && (max - min) / max < 0.75 && g >= b && (g - b) / (max - min) < 0.8 }
  const salida = {}
  window.__vivo.escena.traverse((o) => {
    if (!o.isSkinnedMesh || !/^[a-z]+_v5$/.test(o.name) || !o.geometry.attributes.color) return
    const imagen = o.material.map.image, lienzo = new OffscreenCanvas(imagen.width, imagen.height), ctx = lienzo.getContext('2d')
    ctx.drawImage(imagen, 0, 0)
    const pix = ctx.getImageData(0, 0, imagen.width, imagen.height).data
    const { position, color, uv, skinIndex, skinWeight } = o.geometry.attributes
    const pieles = { cara: [], manos: [] }
    for (let i = 0; i < position.count; i++) {
      let k = 0
      for (let j = 1; j < 4; j++) if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, k)) k = j
      const hueso = o.skeleton.bones[skinIndex.getComponent(i, k)].name.replace(/_\d+$/, '')
      const de = /(Head|Neck)$/.test(hueso) ? 'cara' : /Hand[A-Za-z]*\d?$/.test(hueso) ? 'manos' : null
      if (!de) continue
      const x = Math.min(imagen.width - 1, Math.floor((uv.getX(i) % 1) * imagen.width)), y = Math.min(imagen.height - 1, Math.floor((uv.getY(i) % 1) * imagen.height))
      const p = (y * imagen.width + x) * 4
      if (esPiel(pix[p], pix[p + 1], pix[p + 2])) pieles[de].push({ x: position.getX(i), y: position.getY(i), z: position.getZ(i), l: Math.pow(0.2126 * color.getX(i) + 0.7152 * color.getY(i) + 0.0722 * color.getZ(i), 1 / 2.2) })
    }
    for (const [de, piel] of Object.entries(pieles)) {
    const R = 0.012, celda = (x, y, z) => `${Math.floor(x / R)},${Math.floor(y / R)},${Math.floor(z / R)}`, rejilla = new Map()
    for (const v of piel) { const k = celda(v.x, v.y, v.z); if (!rejilla.has(k)) rejilla.set(k, []); rejilla.get(k).push(v) }
    const media = piel.reduce((s, v) => s + v.l, 0) / piel.length
    let suma = 0, n = 0
    for (let i = 0; i < piel.length; i += 5) {
      const v = piel[i]
      let s = 0, m = 0
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        for (const w of rejilla.get(celda(v.x + dx * R, v.y + dy * R, v.z + dz * R)) ?? []) if ((w.x - v.x) ** 2 + (w.y - v.y) ** 2 + (w.z - v.z) ** 2 < R * R) { s += w.l; m++ }
      }
      if (m > 1) { suma += Math.abs(v.l - s / m); n++ }
    }
    salida[`${o.name} ${de}`] = { piel: piel.length, moteado: +(suma / n / media).toFixed(3) }
    }
  })
  return salida
}

/** The review's fixes of 2026-12-23: reflections that fail, the dash sweep outside its view or during the fade, the screen card's
 * font and the light on the riders' faces. */
async function revision() {
  const abrir = async (query, rutas) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    await context.addInitScript(espiar)
    const page = await context.newPage()
    page.setDefaultTimeout(240000)
    page.on('pageerror', (error) => errors.push(error.message))
    if (rutas) await rutas(page)
    await page.goto(`${url}${query}`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => window.__vivo?.ttff > 0, null, timeouts)
    return { context, page }
  }
  const vivo = await abrir('')
  // during the fade over the still: what was uploaded from the start until just before the 0.6 s fade ends
  await vivo.page.waitForFunction(() => window.__visibleDesde && performance.now() > window.__visibleDesde + 800, null, { timeout: 240000, polling: 100 })
  const enFundido = await vivo.page.evaluate(() => window.__barrido.filter(([t]) => t < window.__visibleDesde + 500).map(([, v]) => v))
  assert.ok(enFundido.length && enFundido.every((v) => !v), `the dash sweep crosses while the still fades: ${Math.max(...enFundido)}`)
  await vivo.page.waitForFunction(() => window.__tablero > 0.3, null, { timeout: 60000, polling: 100 })
  const textos = await vivo.page.evaluate(() => window.__textos.filter((t) => t.texto === 'PUTIFRESA'))
  assert.ok(textos.length && textos.every((t) => t.letra.includes('Archivo') && t.cargada), `the screen card is not drawn with the page's font: ${JSON.stringify(textos)}`)
  // outside the cabin view
  await vivo.page.locator('#p-banda').click()
  await vivo.page.waitForFunction(() => window.__vivo.estado().progreso === 1 && window.__vivo.cargado, null, timeouts)
  await vivo.page.waitForTimeout(1500)
  const fuera = await vivo.page.evaluate(() => window.__tablero)
  assert.equal(fuera, 0, `the dash sweep paints over the windshield at stop 2: ${fuera}`)
  const caras = await vivo.page.evaluate(moteado)
  console.log('face light unevenness', JSON.stringify(caras))
  assert.equal(Object.keys(caras).length, 8, 'the four riders are baked')
  assert.ok(Object.entries(caras).every(([de, c]) => c.piel > 200 && c.moteado < (de.endsWith('manos') ? MOTEADO_MANOS : MOTEADO)), `the light on the riders' skin is blotchy: ${JSON.stringify(caras)}`)
  await vivo.context.close()

  // one dropped request for the reflections: tried again; all of them dropped: the truck is still lit
  let pedidos = 0
  const una = await abrir('', (pg) => pg.route('**/vivo/*.hdr', (r) => (++pedidos === 1 ? r.abort() : r.continue())))
  await una.page.waitForFunction(() => window.__vivo.escena.environment?.name === 'noche', null, { timeout: 60000, polling: 200 })
  await una.context.close()
  const ninguna = await abrir('', (pg) => pg.route('**/vivo/*.hdr', (r) => r.abort()))
  await ready(ninguna.page)
  assert.ok(await ninguna.page.evaluate(() => !!window.__vivo.escena.environment), 'without its HDR the truck has no reflections at all')
  await ninguna.context.close()

  // a strawberry that never answers does not hold the first frame
  const sinFresa = await abrir('', (pg) => pg.route('**/vivo/parada-fresa.glb', () => {}))
  await sinFresa.context.close()
  console.log('review fixes: dash sweep, screen font, face light, dropped reflections and a stalled strawberry passed')
}

/** A lost graphics context, a core file that fails or hangs, and a cast that fails must not leave the visitor on a dead scene. */
async function caidas() {
  const abrir = async (rutas, inicio) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
    if (inicio) await context.addInitScript(inicio)
    const page = await context.newPage()
    page.setDefaultTimeout(240000)
    page.on('pageerror', (error) => errors.push(error.message))
    if (rutas) await rutas(page)
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    return { context, page }
  }
  const sinEscena = (page) => page.waitForFunction(() => document.documentElement.classList.contains('sin-webgl'), null, { timeout: 30000, polling: 100 })
  const enParada = (page, id) => page.evaluate((id) => Math.abs(document.getElementById(id).getBoundingClientRect().top) < 2
    && !!document.querySelector(`#${id} .still img`).offsetParent, id)

  const perdida = await abrir()
  await perdida.page.waitForFunction(() => window.__vivo?.ttff > 0, null, timeouts)
  await perdida.page.locator('#p-caja').click()
  await perdida.page.waitForFunction(() => window.__vivo.estado().progreso === 2, null, timeouts)
  await perdida.page.evaluate(() => document.getElementById('lienzo').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await sinEscena(perdida.page)
  assert.ok(await enParada(perdida.page, 'caja'), 'after a lost context the visitor stays on the same stop, over its own still')
  await perdida.context.close()

  const sinSuelo = await abrir((pg) => pg.route('**/vivo/suelo.webp', (r) => r.abort()))
  await sinEscena(sinSuelo.page)
  await sinSuelo.context.close()

  // the page's limit on the core files (60 s) shortened to 3 s
  const colgado = await abrir((pg) => pg.route('**/vivo/suelo.webp', () => {}),
    () => { const nativo = window.setTimeout; window.setTimeout = (f, ms, ...a) => nativo(f, ms === 60000 ? 3000 : ms, ...a) })
  await sinEscena(colgado.page)
  await colgado.context.close()

  // slow frames on a phone (made-up timestamps, 50 ms apart) and a cast that fails
  const sinReparto = await abrir((pg) => pg.route('**/vivo/reparto.glb', (r) => r.abort()), () => {
    const nativo = window.requestAnimationFrame.bind(window)
    let reloj = 0, cuadro = -1
    window.requestAnimationFrame = (cb) => nativo((t) => { if (t !== cuadro) { cuadro = t; reloj = reloj ? reloj + 50 : performance.now() } cb(reloj) })
  })
  await sinReparto.page.route('**/vivo/reparto-ktx2.glb', (r) => r.abort())
  await sinReparto.page.waitForFunction(() => window.__vivo?.ttff > 0, null, timeouts)
  await sinReparto.page.locator('#p-banda').click()
  await sinReparto.page.waitForFunction(() => window.__vivo.estado().progreso === 1, null, { timeout: 120000, polling: 200 })
  await sinReparto.page.waitForFunction(() => window.__vivo.dpr < 3, null, { timeout: 240000, polling: 200 })
  await sinReparto.context.close()
  console.log('failures: lost context, failed and hung core file, failed cast passed')
}

/** No program is used before it has linked: a program used straight away makes the page wait for the shader compiler, and the
 * still freezes. A state check, not a timing one: at a program's first use (three reads its log there) the driver is asked whether
 * it had finished linking. */
async function enlaces() {
  for (const [width, height, movil] of [[1440, 900, false], [390, 844, true]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: movil, hasTouch: movil })
    await context.addInitScript(() => {
      window.__sinEnlazar = []; window.__programas = 0
      const P = WebGL2RenderingContext.prototype, fuentes = new WeakMap(), de = new WeakMap()
      const fuente = P.shaderSource, adjuntar = P.attachShader, log = P.getProgramInfoLog
      P.shaderSource = function (s, t) { fuentes.set(s, t); return fuente.call(this, s, t) }
      P.attachShader = function (p, s) { de.set(p, (de.get(p) ?? '') + fuentes.get(s)); return adjuntar.call(this, p, s) }
      P.getProgramInfoLog = function (p) {
        window.__programas++
        if (this.getProgramParameter(p, 0x91b1) === false) { // COMPLETION_STATUS_KHR
          const texto = de.get(p) ?? ''
          window.__sinEnlazar.push(['SHADER_TYPE', 'SHADER_NAME'].map((d) => new RegExp(`#define ${d} (\\w+)`).exec(texto)?.[1]).filter(Boolean).join(' ') || 'unnamed')
        }
        return log.call(this, p)
      }
    })
    const page = await context.newPage()
    page.setDefaultTimeout(240000)
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    if (!await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2').getExtension('KHR_parallel_shader_compile'))) {
      console.log('shader waits: NOT CHECKED, this browser has no KHR_parallel_shader_compile')
      await context.close()
      return
    }
    await page.waitForFunction(() => window.__vivo && Object.values(window.__vivo.estado().listo).every((v) => v === 'listo'), null, timeouts)
    for (const p of [1, 2, 3, 0]) await go(page, p)
    await page.waitForTimeout(2000)
    const { programas, sin } = await page.evaluate(() => ({ programas: window.__programas, sin: window.__sinEnlazar }))
    assert.ok(programas > 5, `no program was seen at ${width}`)
    assert.deepEqual(sin, [], `${width}: ${sin.length} of ${programas} programs were used before they had linked`)
    console.log(`${width}: ${programas} programs, all linked before their first use`)
    await context.close()
  }
}

try {
  if (process.env.R3_ENLACES) await enlaces()
  else if (process.env.R3_CAIDAS) await caidas()
  else if (process.env.R3_REVISION) await revision()
  else if (process.env.R3_CREDIT) await credito()
  else if (process.env.R3_DPR) await resolucion()
  else if (process.env.R3_ENTRADA) await entrada()
  else {
    await framing()
    if (!process.env.R3_STOP) { await credito(); await resolucion(); await entrada(); await revision(); await caidas(); await enlaces() }
  }
  if (process.env.R3_COVER) await portada()
  else if (!process.env.R3_STOP && !process.env.R3_CREDIT && !process.env.R3_DPR && !process.env.R3_ENTRADA && !process.env.R3_REVISION && !process.env.R3_CAIDAS && !process.env.R3_ENLACES) await injection()
} finally {
  await browser.close()
}
assert.deepEqual(errors, [])
console.log('ALL PASS')
