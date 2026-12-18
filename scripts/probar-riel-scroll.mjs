#!/usr/bin/env node
// Browser regression of the four-stop rail (ticket 32). Build and serve dist first (scripts/servir-dist.mjs), then:
//   PW=<playwright-core dir> node scripts/probar-riel-scroll.mjs <url> [chromium] [out dir]
// SOLO=<name,name> runs only those scenarios: abierta, retenidos, fallos, horno, encuadre, jinetes.
// Everything under SwiftShader: long timeouts, deviceScaleFactor 1. Screenshots land in <out dir> (default /mnt/e/tmp/mto-32).
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW || 'playwright-core')
const [url = 'http://127.0.0.1:4651/escena/', executablePath = '/snap/bin/chromium', salida = '/mnt/e/tmp/mto-32'] = process.argv.slice(2)
const solo = process.env.SOLO ? process.env.SOLO.split(',') : null
const toca = (n) => !solo || solo.includes(n)
mkdirSync(salida, { recursive: true })

const STILLS = JSON.parse(readFileSync(new URL('../docs/wayfinder/escenas/assets/19-stills/cameras.json', import.meta.url), 'utf8')).stills
const RUTA = readFileSync(new URL('../src/lib/vivoRuta.ts', import.meta.url), 'utf8')
const RETRATO = RUTA.match(/const TRASERA_B_MOVIL: Parada = \{ pos: (\[[^\]]+\]), mira: (\[[^\]]+\]), lens: ([\d.]+) \}/)
assert.ok(RETRATO, 'portrait stop-4 pose in vivoRuta.ts')
const POSE_RETRATO = { pos: JSON.parse(RETRATO[1]), mira: JSON.parse(RETRATO[2]), lens: Number(RETRATO[3]) }
const CLAVES = ['19-stop1-consola', '19-stop2-techo', '19-stop3-fechas', '19-stop4-trasera-b']
const b2t = ([x, y, z]) => [x, z, -y]
const IDS = ['cabina', 'caja', 'gira', 'placa']
const VIEWPORTS = { 390: { width: 390, height: 844 }, 1440: { width: 1440, height: 900 } }
const LARGO = 240000 // ms: SwiftShader

const browser = await chromium.launch({ executablePath, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errores = []

async function pagina(viewport, { query = '', rutas = async () => {} } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  await ctx.route('**/wa/**', (r) => r.abort()) // the Contratar link never leaves the page
  const page = await ctx.newPage()
  page.setDefaultTimeout(LARGO)
  page.on('pageerror', (e) => errores.push(e.message))
  page.on('popup', (p) => p.close())
  await rutas(page, ctx)
  await page.goto(url + query, { waitUntil: 'load' })
  return { page, ctx }
}
const estado = (page) => page.evaluate(() => window.__vivo?.estado())
const listoTodo = (page) => page.waitForFunction(() => { const s = window.__vivo?.estado(); return s && Object.values(s.listo).every((v) => v === 'listo') }, null, { timeout: LARGO, polling: 250 })
const alScroll = (page, p) => page.evaluate((p) => {
  const s = [...document.querySelectorAll('main section')], i = Math.min(Math.floor(p), s.length - 2), u = p - i
  scrollTo(0, Math.round(s[i].offsetTop + u * (s[i + 1].offsetTop - s[i].offsetTop)))
}, p)
// Posts the scroll position, waits for the rail to show what it should.
const mostrando = (page, p, { reposo } = {}) => page.waitForFunction(({ p, reposo }) => {
  const s = window.__vivo?.estado()
  return s && Math.abs(s.objetivo - p) < 0.01 && Math.abs(s.progreso - s.objetivo) < 1e-9 && (reposo === undefined || s.reposo === reposo)
}, { p, reposo }, { timeout: LARGO, polling: 200 })
const cerca = (a, b, tol = 1e-6) => a.length === b.length && a.every((x, k) => Math.abs(x - b[k]) <= tol)
// Records the displayed progress of every frame until stopped.
const grabar = (page) => page.evaluate(() => {
  window.__muestras = []
  const paso = () => { if (window.__muestras) { window.__muestras.push(window.__vivo.estado().progreso); requestAnimationFrame(paso) } }
  requestAnimationFrame(paso)
})
const parar = (page) => page.evaluate(() => { const m = window.__muestras; window.__muestras = null; return m })
const marca = (page) => page.evaluate(() => performance.now())
const nSeccion = (page, i) => page.evaluate((i) => document.querySelectorAll('main section')[i].offsetTop, i)

async function dom(page) {
  assert.deepEqual(await page.locator('main section').evaluateAll((e) => e.map((x) => x.id)), IDS)
  assert.equal(await page.locator('main section h2').count(), 4)
  assert.deepEqual(await page.locator('main section > a[href^="#"]').evaluateAll((l) => l.map((a) => a.getAttribute('href'))), ['#caja', '#gira', '#placa', '#fin'])
}

// ---- 1. the page, the navigation and the rail with the opening download held, then released
if (toca('abierta')) {
  console.log('== abierta')
  let soltar
  const retenido = new Promise((r) => { soltar = r })
  let pedida
  const empezo = new Promise((r) => { pedida = r })
  const { page, ctx } = await pagina(VIEWPORTS[390], {
    rutas: async (pg) => {
      await pg.addInitScript(() => {
        window.__paint = null
        new PerformanceObserver((l) => { const f = l.getEntries().find((e) => e.name === 'first-contentful-paint'); if (f) window.__paint = f.startTime }).observe({ type: 'paint', buffered: true })
      })
      await pg.route('**/vivo/parada-cabina.glb', async (r) => { pedida(); await Promise.race([retenido, new Promise((x) => setTimeout(x, LARGO))]); await r.continue() })
    },
  })
  await empezo
  assert.ok(await page.evaluate(() => window.__paint > 0), 'first paint precedes the GLB request')
  assert.equal(await page.evaluate(() => document.documentElement.dataset.listo), undefined, 'scene still held')
  for (const sel of ['h1', '#escenas', '#cabina h2']) {
    assert.ok(await page.locator(sel).isVisible(), sel + ' visible before the scene')
    assert.equal(await page.locator(sel).evaluate((e) => !!e.closest('[inert]')), false)
  }
  await dom(page)
  const aqui = (id) => page.waitForFunction((id) => location.hash === '#' + id && Math.abs(scrollY - document.getElementById(id).offsetTop) < 2, id)
  const actual = (id) => page.waitForFunction((id) => document.querySelector('#escenas [aria-current="true"]')?.id === 'p-' + id, id)
  await page.locator('#p-caja').click(); await aqui('caja'); await actual('caja')
  await page.locator('#caja > a[href="#gira"]').focus(); await page.keyboard.press('Enter')
  await aqui('gira'); await actual('gira') // DOM navigation owns aria-current, before WebGL exists
  assert.equal(await page.evaluate(() => document.activeElement.id), 'gira', 'skip places focus at the next section')
  await page.goBack(); await aqui('caja')
  await page.goForward(); await aqui('gira')
  await page.locator('#p-cabina').click(); await aqui('cabina')
  for (let i = 0; i < 4; i++) {
    const objetivo = IDS[i + 1] ?? 'fin'
    await page.locator('#' + IDS[i] + ' > a[href^="#"]').focus(); await page.keyboard.press('Enter')
    await page.waitForFunction((t) => location.hash === '#' + t && document.activeElement.id === t, objetivo)
  }
  await page.locator('#p-gira').click(); await aqui('gira')
  const antes = await page.evaluate(() => ({ cabina: !!window.__vivo }))
  assert.equal(antes.cabina, false)
  console.log('early navigation passed; releasing the opening download')
  soltar()
  await page.waitForFunction(() => document.documentElement.dataset.listo === '1' && window.__vivo)
  // the pre-load navigation survives the scene: held at the last complete stop until the stop's pieces are on screen
  await listoTodo(page)
  await mostrando(page, 2, { reposo: true })
  let s = await estado(page)
  assert.equal(s.actual, 2)
  assert.ok(cerca(s.cam, b2t(STILLS[CLAVES[2] + '-v'].pos)), 'windshield stop pose after the pre-load navigation')
  // keyboard: arrows, Home, End, Tab
  await page.locator('#p-gira').focus(); await page.keyboard.press('ArrowRight')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'p-placa'); assert.equal(await page.evaluate(() => location.hash), '#placa')
  await mostrando(page, 3, { reposo: true })
  await page.keyboard.press('ArrowLeft'); assert.equal(await page.evaluate(() => document.activeElement.id), 'p-gira'); await mostrando(page, 2, { reposo: true })
  await page.keyboard.press('Home'); assert.equal(await page.evaluate(() => location.hash), '#cabina'); await mostrando(page, 0, { reposo: true })
  await page.keyboard.press('End'); assert.equal(await page.evaluate(() => location.hash), '#placa'); await mostrando(page, 3, { reposo: true })
  await page.keyboard.press('Tab'); assert.notEqual(await page.evaluate(() => document.activeElement.id), 'p-placa')
  // the persistent Contratar link is on top and focusable at every stop (never clicked: the booking leaves the page)
  for (let i = 0; i < 4; i++) {
    await page.locator('#p-' + IDS[i]).click(); await mostrando(page, i, { reposo: true })
    const encima = await page.evaluate(() => { const a = document.querySelector('#acciones a'), r = a.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === a && r.height >= 44 })
    assert.ok(encima, 'Contratar usable at stop ' + i)
  }
  // direct jumps show the destination, never a stop on the way
  for (const [de, a] of [[0, 3], [3, 1], [1, 2], [2, 0], [0, 2]]) {
    await page.locator('#p-' + IDS[de]).click(); await mostrando(page, de, { reposo: true })
    const antesPos = (await estado(page)).progreso
    await grabar(page)
    await page.locator('#p-' + IDS[a]).click(); await mostrando(page, a, { reposo: true })
    const m = await parar(page)
    const raros = m.filter((x) => Math.abs(x - antesPos) > 1e-9 && Math.abs(x - a) > 1e-9)
    assert.deepEqual(raros, [], `jump ${de} -> ${a} passes through nothing`)
  }
  // reversal across every cut: the same position gives the same camera whichever way it was reached
  for (let i = 0; i < 3; i++) for (const u of [0.3, 0.45, 0.5, 0.55, 0.7]) {
    await alScroll(page, i); await mostrando(page, i)
    await alScroll(page, i + u); await mostrando(page, i + u); const ida = await estado(page)
    await alScroll(page, i + 1); await mostrando(page, i + 1)
    await alScroll(page, i + u); await mostrando(page, i + u); const vuelta = await estado(page)
    assert.ok(cerca(ida.cam, vuelta.cam, 1e-9) && cerca(ida.mira, vuelta.mira, 1e-9) && ida.lens === vuelta.lens, `leg ${i} u ${u}: forward = reverse`)
  }
  // reload at #gira and a direct #placa entry
  await page.goto(new URL('#gira', url).href, { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' })
  await page.waitForFunction(() => document.documentElement.dataset.listo === '1')
  await listoTodo(page); await mostrando(page, 2, { reposo: true })
  await page.goto(new URL('#placa', url).href, { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' })
  await page.waitForFunction(() => document.documentElement.dataset.listo === '1')
  await listoTodo(page); await mostrando(page, 3, { reposo: true })
  assert.ok(cerca((await estado(page)).cam, b2t(POSE_RETRATO.pos)))
  await page.goBack(); await page.waitForFunction(() => location.hash === '#gira'); await mostrando(page, 2, { reposo: true })
  await page.goForward(); await page.waitForFunction(() => location.hash === '#placa'); await mostrando(page, 3, { reposo: true })
  await page.locator('#placa > a[href^="#"]').focus(); await page.keyboard.press('Enter')
  await page.waitForFunction(() => location.hash === '#fin' && document.activeElement.id === 'fin')
  assert.equal((await estado(page)).progreso, 3, 'rear B holds through #fin')

  // the plate: no booking from the canvas while moving or at the earlier holds; only at rear B
  await page.evaluate(() => { window.__clics = 0; const a = document.getElementById('placa-whatsapp'); a.addEventListener('click', (e) => { e.preventDefault(); window.__clics++ }) })
  const punto = () => page.evaluate(() => {
    const o = window.__vivo.escena.getObjectByName('placa_whatsapp'); if (!o) return null
    const v = o.getWorldPosition(new o.position.constructor()).project(window.__vivo.cam)
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, dentro: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 }
  })
  let hecho = 0
  for (const p of [0, 0.4, 1, 1.4, 2, 2.4, 2.7]) {
    await alScroll(page, p); await mostrando(page, p)
    const pt = await punto()
    if (!pt?.dentro) continue
    await page.mouse.move(pt.x, pt.y); await page.mouse.down(); await page.mouse.up()
    hecho++
  }
  assert.equal(await page.evaluate(() => window.__clics), 0, 'the canvas never books outside rear B (' + hecho + ' clicks tried on a visible plate)')
  await alScroll(page, 3); await mostrando(page, 3, { reposo: true })
  const pt = await punto()
  if (pt?.dentro) {
    await page.mouse.move(pt.x, pt.y); await page.mouse.down(); await page.mouse.up()
    assert.equal(await page.evaluate(() => window.__clics), 1, 'the plate books at rear B')
    console.log('plate on screen at rear B and booked once')
  } else console.log('plate not on screen at rear B: the positive click was not exercised')
  await alScroll(page, 2.6); await mostrando(page, 2.6)
  await page.mouse.move(2, 2)
  assert.equal(await page.evaluate(() => document.getElementById('lienzo').style.cursor), '')
  await ctx.close()
  console.log('PASS abierta')
}

// ---- 2. a held download: the rail keeps the last complete stop, then shows the destination directly
if (toca('retenidos')) {
  for (const [nombre, patron, hash, destino, quien, otros] of [
    ['exterior', '**/vivo/parada-carroceria.glb', '#caja', 1, 'exterior', []],
    ['camino', '**/vivo/coche_*.glb', '#placa', 3, 'camino', ['exterior']],
    ['reparto', '**/vivo/reparto*.glb', '#gira', 2, 'reparto', ['exterior', 'camino']],
  ]) {
    console.log('== retenido', nombre)
    let soltar
    const retenido = new Promise((r) => { soltar = r })
    const { page, ctx } = await pagina(VIEWPORTS[390], { rutas: (pg) => pg.route(patron, async (r) => { await Promise.race([retenido, new Promise((x) => setTimeout(x, LARGO))]); await r.continue() }) })
    await page.waitForFunction(() => document.documentElement.dataset.listo === '1')
    await grabar(page)
    await page.evaluate((h) => { location.hash = h }, hash)
    await page.waitForFunction((d) => { const s = window.__vivo.estado(); return Math.abs(s.objetivo - d) < 0.01 }, destino)
    // wait until everything else needed is on screen, then watch the held one
    await page.waitForFunction((o) => o.every((k) => window.__vivo.estado().listo[k] === 'listo'), otros, { polling: 250 })
    await page.waitForTimeout(3000)
    let s = await estado(page)
    assert.notEqual(s.listo[quien], 'listo', quien + ' is still held')
    assert.equal(s.progreso, 0, 'the previous complete stop stays: ' + JSON.stringify(s.listo))
    assert.ok(cerca(s.cam, b2t(STILLS[CLAVES[0] + '-v'].pos)), 'camera at the opening stop while ' + quien + ' is held')
    const vistos = (await parar(page))
    assert.ok(vistos.every((x) => x === 0), 'no intermediate stop while held')
    await grabar(page)
    soltar()
    await listoTodo(page); await mostrando(page, destino, { reposo: true })
    s = await estado(page)
    const pose = destino === 3 ? POSE_RETRATO : STILLS[CLAVES[destino] + '-v']
    assert.ok(cerca(s.cam, b2t(pose.pos)), 'destination pose appears directly once ready')
    const despues = await parar(page)
    assert.ok(despues.every((x) => x === 0 || x === destino), 'the jump shows only the old stop and the destination: ' + [...new Set(despues)].join(','))
    await ctx.close()
    console.log('PASS retenido', nombre)
  }
}

// ---- 3. a failed download never advances readiness, is not retried per frame, and does not block native navigation
if (toca('fallos')) {
  for (const [nombre, patron, hash, quien] of [['exterior', '**/vivo/parada-carroceria.glb', '#caja', 'exterior'], ['camino', '**/vivo/coche_*.glb', '#placa', 'camino']]) {
    console.log('== fallo', nombre)
    let peticiones = 0
    const { page, ctx } = await pagina(VIEWPORTS[390], { rutas: (pg) => pg.route(patron, (r) => { peticiones++; r.abort() }) })
    await page.waitForFunction(() => document.documentElement.dataset.listo === '1')
    await page.evaluate((h) => { location.hash = h }, hash)
    await page.waitForFunction((q) => window.__vivo.estado().listo[q] === 'fallo', quien)
    const n1 = peticiones
    await page.waitForTimeout(4000)
    assert.equal(peticiones, n1, 'no per-frame retries')
    const s = await estado(page)
    assert.equal(s.progreso, 0, 'the last complete stop stays')
    assert.notEqual(s.listo[quien], 'listo')
    // native navigation still works, and an explicit navigation retries once (bounded)
    await page.locator('#p-cabina').click()
    await page.waitForFunction(() => location.hash === '#cabina' && scrollY < 2)
    await page.locator('#p-placa').click()
    await page.waitForFunction(() => location.hash === '#placa' && Math.abs(scrollY - document.getElementById('placa').offsetTop) < 2)
    await page.waitForTimeout(3000)
    assert.ok(peticiones <= n1 + 8, `retries bounded by navigation: ${n1} -> ${peticiones}`)
    assert.equal((await estado(page)).listo[quien] === 'listo', false)
    assert.equal(await page.evaluate(() => document.querySelector('#escenas [aria-current="true"]').id), 'p-placa')
    await ctx.close()
    console.log('PASS fallo', nombre, 'requests', n1, '->', peticiones)
  }
}

// ---- 3b. a phone without the cast's baked light must not swap the riders in dark: it fails before the download, keeps the arms, recovers
if (toca('horno')) {
  console.log('== horno del reparto ausente (telefono)')
  let pedidosReparto = 0, horno404 = 0
  const { page, ctx } = await pagina(VIEWPORTS[390], {
    rutas: async (pg) => {
      pg.on('request', (r) => { if (/\/vivo\/reparto[^/]*\.glb/.test(r.url())) pedidosReparto++ })
      await pg.route('**/vivo/cabina-horno-reparto-p.bin', (r) => { horno404++; r.fulfill({ status: 404, body: 'no' }) })
    },
  })
  await page.waitForFunction(() => document.documentElement.dataset.listo === '1')
  assert.equal(await page.evaluate(() => window.__vivo.telefono), true, 'phone tier')
  const brazos = await page.evaluate(() => window.__vivo.clips.join())
  await page.evaluate(() => { location.hash = '#gira' })
  await page.waitForFunction(() => window.__vivo.estado().listo.reparto === 'fallo')
  await page.waitForTimeout(3000)
  let s = await estado(page)
  assert.ok(horno404 >= 1, 'the bake was requested')
  assert.equal(pedidosReparto, 0, 'the 4 MB cast download never starts without its bake')
  assert.equal(await page.evaluate(() => window.__vivo.cargado), false, 'the riders were not swapped')
  assert.equal(await page.evaluate(() => window.__vivo.clips.join()), brazos, 'the arms stay')
  assert.equal(s.progreso, 0, 'the last complete stop stays')
  const peticiones = horno404
  await page.waitForTimeout(3000)
  assert.equal(horno404, peticiones, 'no per-frame retries')
  // recovery: the file comes back, an explicit navigation retries once, and the destination appears directly
  await page.unroute('**/vivo/cabina-horno-reparto-p.bin')
  await page.locator('#p-cabina').click(); await page.waitForFunction(() => location.hash === '#cabina')
  await page.locator('#p-gira').click()
  await listoTodo(page)
  await mostrando(page, 2, { reposo: true })
  s = await estado(page)
  assert.ok(cerca(s.cam, b2t(STILLS[CLAVES[2] + '-v'].pos)), 'stop C after the recovery')
  assert.equal(await page.evaluate(() => window.__vivo.cargado), true)
  assert.notEqual(await page.evaluate(() => window.__vivo.clips.join()), brazos, 'the full cast replaced the arms')
  await ctx.close()
  console.log('PASS horno', 'bake 404s', horno404, 'cast requests before recovery', pedidosReparto)
}

// ---- 4. framing at rest on all four stops, and both sides of every cut, at both widths (?f=0 freezes the cast and the road)
const encuadre = {}, lumas = {}
if (toca('encuadre')) {
  for (const w of [390, 1440]) {
    console.log('== encuadre', w)
    const { page, ctx } = await pagina(VIEWPORTS[w], { query: '?f=0' })
    await page.waitForFunction(() => document.documentElement.dataset.listo === '1')
    await alScroll(page, 1.5) // the exterior and the road are demanded from the roof on
    await listoTodo(page)
    await page.waitForFunction(() => window.__vivo.cargado === true && getComputedStyle(document.getElementById('lienzo')).opacity === '1')
    const orientacion = w === 390 ? 'v' : 'h'
    for (let i = 0; i < 4; i++) {
      await alScroll(page, i); await mostrando(page, i, { reposo: true })
      const ref = w === 390 && i === 3
        ? { pos: [1.72, -4.5, 1.5], mira: [1.72, -2.0, 1.0], lens: 28, fov_h_deg: 49.103 }
        : STILLS[CLAVES[i] + '-' + orientacion]
      const r = await page.evaluate(() => { const s = window.__vivo.estado(), c = window.__vivo.cam; return { ...s, fov: c.fov, aspect: c.aspect } })
      assert.equal(r.actual, i)
      assert.ok(cerca(r.cam, b2t(ref.pos)), `stop ${i} position`)
      assert.ok(cerca(r.mira, b2t(ref.mira)), `stop ${i} look-at`)
      assert.ok(Math.abs(r.lens - ref.lens) < 1e-6, `stop ${i} lens`)
      const horizontal = (2 * Math.atan(Math.tan((r.fov * Math.PI) / 360) * r.aspect) * 180) / Math.PI
      assert.ok(Math.abs(horizontal - ref.fov_h_deg) < 0.01, `stop ${i} horizontal fov ${horizontal.toFixed(3)} vs ${ref.fov_h_deg}`)
      await page.screenshot({ path: `${salida}/reposo-${w}-${i}.png` })
      encuadre[`${w}-${i}`] = { cam: r.cam, fov_h: +horizontal.toFixed(3) }
    }
    for (let i = 0; i < 3; i++) {
      const a = await nSeccion(page, i), b = await nSeccion(page, i + 1), medio = Math.round(a + (b - a) / 2)
      for (const [lado, y] of [['antes', medio - 1], ['despues', medio]]) {
        await page.evaluate((y) => scrollTo(0, y), y)
        await page.waitForFunction((y) => scrollY === y && Math.abs(window.__vivo.estado().progreso - window.__vivo.estado().objetivo) < 1e-9, y)
        await page.waitForTimeout(400)
        await page.screenshot({ path: `${salida}/corte-${w}-${i}-${lado}.png` })
        // mean luma of the canvas alone (no DOM overlay): both sides of a cut must be dark, ticket 32 review (was .145-.323)
        const luma = await page.evaluate(() => {
          const c = document.createElement('canvas'); c.width = 48; c.height = 30
          const g = c.getContext('2d'); g.drawImage(document.getElementById('lienzo'), 0, 0, 48, 30)
          const d = g.getImageData(0, 0, 48, 30).data; let s = 0
          for (let k = 0; k < d.length; k += 4) s += (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255
          return s / (d.length / 4)
        })
        lumas[`${w}-${i}-${lado}`] = +luma.toFixed(3)
        assert.ok(luma < 0.16, `cut ${i} ${lado} at ${w}: canvas luma ${luma.toFixed(3)} is not dark`)
      }
    }
    await ctx.close()
  }
  console.log('PASS encuadre', JSON.stringify(encuadre))
  console.log('cut-side canvas luma', JSON.stringify(lumas))
}

// ---- 5. the cast moves: sweep the six visible legs against the posed skinned riders' triangles across their clip cycles
if (toca('jinetes')) {
  console.log('== jinetes')
  const { page, ctx } = await pagina(VIEWPORTS[1440], { query: '?f=0' })
  await page.waitForFunction(() => document.documentElement.dataset.listo === '1')
  await alScroll(page, 1.5); await listoTodo(page)
  await page.waitForFunction(() => window.__vivo.cargado === true)
  // the six visible legs, straight from the production route module (bun reads the TypeScript)
  const legs = JSON.parse(execFileSync('bun', ['-e', `import { PARADAS, CORTES } from './src/lib/vivoRuta'
    console.log(JSON.stringify([0, 1, 2].flatMap((i) => [['sale ' + i, PARADAS[i].pos, CORTES[i].salida.pos, Math.min(PARADAS[i].lens, CORTES[i].salida.lens)], ['entra ' + i, CORTES[i].entrada.pos, PARADAS[i + 1].pos, Math.min(CORTES[i].entrada.lens, PARADAS[i + 1].lens)]])))`], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' }))
  // the triangle sweep runs in the page on the posed skinned meshes; its maths is scripts/geom-segmento.mjs, injected without its export
  await page.addScriptTag({ content: readFileSync(new URL('./geom-segmento.mjs', import.meta.url), 'utf8').replace(/export \{[^}]*\}\s*$/, 'window.segTri = segTri') })
  const r = await page.evaluate((legs) => {
    const v = window.__vivo, escena = v.escena
    const b2t = ([x, y, z]) => [x, z, -y]
    const L = legs.map(([n, p, q]) => ({ n, p: b2t(p), q: b2t(q) }))
    for (const l of L) { l.lo = [0, 1, 2].map((i) => Math.min(l.p[i], l.q[i])); l.hi = [0, 1, 2].map((i) => Math.max(l.p[i], l.q[i])) }
    const duracion = Math.max(...v.mezclas.flatMap((m) => m._actions.map((a) => a._clip.duration)))
    const mejor = L.map(({ n }) => ({ n, d: Infinity, t: 0, malla: '', en: null, s: 0 }))
    let triangulos = 0, mallas = 0
    const T = 12, out = new (escena.position.constructor)(), tri = { a: null, b: null, c: null }
    for (let k = 0; k <= T; k++) {
      const t = (duracion * k) / T
      v.mezclas.forEach((m) => m.setTime(t))
      escena.updateMatrixWorld(true)
      escena.traverse((o) => {
        if (!o.isSkinnedMesh) return
        o.skeleton.update()
        if (k === 0) mallas++
        const n = o.geometry.attributes.position.count, idx = o.geometry.index
        const pv = new Float64Array(n * 3)
        for (let i = 0; i < n; i++) { o.getVertexPosition(i, out).applyMatrix4(o.matrixWorld); pv[i * 3] = out.x; pv[i * 3 + 1] = out.y; pv[i * 3 + 2] = out.z }
        const total = idx ? idx.count : n
        for (let f = 0; f + 2 < total; f += 3) {
          const ia = (idx ? idx.getX(f) : f) * 3, ib = (idx ? idx.getX(f + 1) : f + 1) * 3, ic = (idx ? idx.getX(f + 2) : f + 2) * 3
          triangulos++
          let lo0, lo1, lo2, hi0, hi1, hi2
          lo0 = Math.min(pv[ia], pv[ib], pv[ic]); hi0 = Math.max(pv[ia], pv[ib], pv[ic])
          lo1 = Math.min(pv[ia + 1], pv[ib + 1], pv[ic + 1]); hi1 = Math.max(pv[ia + 1], pv[ib + 1], pv[ic + 1])
          lo2 = Math.min(pv[ia + 2], pv[ib + 2], pv[ic + 2]); hi2 = Math.max(pv[ia + 2], pv[ib + 2], pv[ic + 2])
          for (let j = 0; j < L.length; j++) {
            const l = L[j]
            const sep = Math.hypot(Math.max(0, l.lo[0] - hi0, lo0 - l.hi[0]), Math.max(0, l.lo[1] - hi1, lo1 - l.hi[1]), Math.max(0, l.lo[2] - hi2, lo2 - l.hi[2]))
            if (sep >= mejor[j].d) continue
            tri.a = [pv[ia], pv[ia + 1], pv[ia + 2]]; tri.b = [pv[ib], pv[ib + 1], pv[ib + 2]]; tri.c = [pv[ic], pv[ic + 1], pv[ic + 2]]
            const r = window.segTri(l.p, l.q, tri)
            if (r.d < mejor[j].d) mejor[j] = { n: l.n, d: r.d, t, malla: o.name, en: [tri.a[0], -tri.a[2], tri.a[1]].map((x) => +x.toFixed(3)), s: +r.s.toFixed(2) }
          }
        }
      })
    }
    return { duracion, mallas, triangulos, mejor }
  }, legs)
  // what the camera needs around its line: the sway bound at the leg's distance from the origin (vivoSecciones.ts: 0.008 + 0.0085 R), plus the
  // near-plane corner radius (0.03 m plane, phone-narrow 0.4 aspect, the leg's widest lens)
  const necesario = legs.map(([, p, q, lens]) => {
    const R = Math.max(Math.hypot(...p), Math.hypot(...q)), h = Math.tan(0.75 * Math.atan(18 / lens)), v = h / 0.4
    return 0.008 + 0.0085 * R + Math.hypot(0.03, 0.03 * h, 0.03 * v)
  })
  r.mejor.forEach((m, j) => console.log(`${m.n.padEnd(10)} needs ${necesario[j].toFixed(3)} m; nearest rider triangle ${m.d.toFixed(3)} m (${m.malla} at t ${m.t.toFixed(2)} s, corner ${m.en}, along leg ${m.s})`))
  console.log(`skinned meshes ${r.mallas}, triangle samples ${r.triangulos}, clip length ${r.duracion.toFixed(2)} s`)
  r.mejor.forEach((m, j) => assert.ok(m.d > necesario[j], `${m.n}: riders clear by ${necesario[j].toFixed(3)} m (sway + near plane), nearest triangle ${m.d.toFixed(3)} m`))
  await ctx.close()
  console.log('PASS jinetes')
}

await browser.close()
assert.deepEqual(errores, [])
console.log('ALL PASS')
