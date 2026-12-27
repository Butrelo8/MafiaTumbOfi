#!/usr/bin/env node
// Ticket 47: stills and visibility of the instrument glass (src/lib/vivoTablero.ts) in the live scene, without wiring it into the
// page. The module is bundled here and dropped into the running page, built from the scene's own three classes.
//   bun run build && node scripts/servir-dist.mjs dist 4741      (another shell)
//   PW=E:\tmp\pw-vivo\node_modules\playwright-core CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe" \
//   WSLENV=PW:CHROME node scripts/vivo-tablero-tomas.mjs http://127.0.0.1:4741/escena/ <config.json> <out_dir>
// Under WSL it bundles here and re-runs itself in Windows node for the GPU. Config: [{ "tag", "look": "hoy"|"clasico"|
// "a-la-vista"|"supersport", "mover": { "1440": {"pos":[x,y,z],"mira":[x,y,z],"lente":k,"corte":m}, "390": {...} }, "mascara" }]
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const [url, config, out] = process.argv.slice(2)
const aqui = dirname(fileURLToPath(import.meta.url))
const raiz = resolve(aqui, '..')

if (process.platform !== 'win32') {
  const require = createRequire(import.meta.url)
  const esbuild = require('esbuild')
  mkdirSync(out, { recursive: true })
  const shim = ['BufferAttribute', 'BufferGeometry', 'CanvasTexture', 'Mesh', 'MeshStandardMaterial', 'SRGBColorSpace', 'Vector3'].map((n) => `export const ${n} = window.__tres.${n}`).join('\n')
  await esbuild.build({
    entryPoints: [join(raiz, 'src/lib/vivoTablero.ts')], bundle: true, format: 'iife', globalName: 'Tablero', outfile: join(out, 'tablero.js'),
    plugins: [{ name: 'tres', setup(b) {
      b.onResolve({ filter: /^three$/ }, () => ({ path: 'tres', namespace: 'tres' }))
      b.onLoad({ filter: /.*/, namespace: 'tres' }, () => ({ contents: shim, loader: 'js' }))
    } }],
  })
  const win = (p) => execFileSync('wslpath', ['-w', resolve(p)]).toString().trim()
  execFileSync('node.exe', [win(fileURLToPath(import.meta.url)), url, win(config), win(out)], { stdio: 'inherit', cwd: raiz })
  process.exit(0)
}

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW)
const catalogo = JSON.parse(readFileSync(join(raiz, 'src/data/catalog.json'))).releases[0]
const tomas = JSON.parse(readFileSync(config))
const SIZES = { 390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 1440: { viewport: { width: 1440, height: 900 } } }
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--ignore-gpu-blocklist'] })
const informe = []
for (const toma of tomas) for (const w of toma.anchos ?? [1440, 390]) {
  const ctx = await browser.newContext(SIZES[w])
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()) })
  await page.goto(`${url}?f=0`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__vivo?.cargado && window.__vivo.escena.getObjectByName('pantalla-release')?.parent
    && (window.__vivo.telefono || window.__vivo.bloom) && getComputedStyle(document.querySelector('#lienzo')).opacity === '1', null, { timeout: 180000 })
  await page.waitForTimeout(2500)
  await page.evaluate(() => {
    const card = window.__vivo.escena.getObjectByName('pantalla-release'), glass = card.parent
    window.__tres = { Mesh: card.constructor, BufferGeometry: card.geometry.constructor, BufferAttribute: card.geometry.attributes.position.constructor,
      CanvasTexture: card.material.map.constructor, MeshStandardMaterial: glass.material.constructor, SRGBColorSpace: 'srgb', Vector3: card.position.constructor }
  })
  await page.addScriptTag({ path: join(out, 'tablero.js') })
  const mover = toma.mover?.[w]
  const datos = await page.evaluate(async ({ toma, mover, catalogo, telefono }) => {
    const v = window.__vivo, cam = v.cam, V = cam.position.constructor
    if (mover) { // a proposed camera: the rail writes the pose every frame, so the offset rides on its writes
      const suma = (obj, d) => { const copiar = obj.copy; obj.copy = function (o) { copiar.call(this, o); this.x += d[0]; this.y += d[1]; this.z += d[2]; return this } }
      suma(cam.position, mover.pos ?? [0, 0, 0])
      suma(v.mira, mover.mira ?? [0, 0, 0])
      if (mover.lente) {
        const proyectar = cam.updateProjectionMatrix
        cam.updateProjectionMatrix = function () { const f = this.fov; this.fov = (2 * Math.atan(Math.tan((f * Math.PI) / 360) / mover.lente) * 180) / Math.PI; proyectar.call(this); this.fov = f }
      }
      dispatchEvent(new Event('resize'))
    }
    const card = v.escena.getObjectByName('pantalla-release'), pantalla = card.parent
    let malla
    if (toma.look !== 'hoy') {
      const portada = new Image()
      portada.src = catalogo.cover
      await portada.decode()
      await Promise.all(['400', '600'].map((p) => document.fonts.load(`${p} 34px Archivo`)))
      card.material.visible = false // kept for the framing: the page offsets the camera from its bounds
      malla = Tablero.crearTablero(pantalla, toma.look, { portada, titulo: catalogo.title, banda: 'Mafia Tumbada', kmh: 69, rpm: 1.3, hora: '23:47' }, telefono, mover?.corte ?? toma.corte)
    }
    await new Promise((r) => setTimeout(r, 1500))
    return { cam: cam.position.toArray(), mira: v.mira.toArray(), fov: cam.fov, vista: cam.view?.offsetY, calls: v.calls, lienzo: [v.cam.aspect],
      textura: malla ? [malla.material.emissiveMap.image.width, malla.material.emissiveMap.image.height] : [card.material.map.image.width, card.material.map.image.height] }
  }, { toma, mover, catalogo, telefono: w === 390 })
  const base = join(out, `${toma.tag}-${w}`)
  await page.screenshot({ path: `${base}.png` })
  if (toma.mascara) { // the two displays flat magenta and green: with what is in front, and alone
    const rects = await page.evaluate(() => {
      const v = window.__vivo, m = v.escena.getObjectByName('tablero') ?? null
      const card = v.escena.getObjectByName('pantalla-release')
      const malla = m ?? Tablero.crearTablero(card.parent, 'clasico', { portada: document.createElement('canvas'), titulo: '', banda: '', kmh: 0, rpm: 0, hora: '' }, false)
      card.material.visible = false
      const canvas = malla.material.emissiveMap.image, c = canvas.getContext('2d'), g = Tablero.planoDelCristal(card.parent)
      const W = g.u1 - g.u0, H = g.v1 - g.v0, sx = canvas.width / W, sy = canvas.height / H, alto = 312 / 2852, ancho = 833 / 2852
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.fillStyle = '#000'
      c.fillRect(0, 0, canvas.width, canvas.height)
      for (const [x, color] of [[0.06, '#ff00ff'], [0.385, '#00ff00']]) { c.fillStyle = color; c.fillRect(x * sx, ((H - alto) / 2) * sy, ancho * sx, alto * sy) }
      Object.assign(malla.material, { envMapIntensity: 0, emissiveIntensity: 1, roughness: 1 })
      malla.material.emissiveMap.needsUpdate = true
      malla.material.needsUpdate = true
      // unclipped size in CSS px of each display, from its projected corners
      malla.updateWorldMatrix(true, false)
      return [0.06, 0.385].map((x) => {
        const q = [[x, (H - alto) / 2], [x + ancho, (H - alto) / 2], [x + ancho, (H + alto) / 2], [x, (H + alto) / 2]].map(([a, b]) => {
          const p = card.parent.localToWorld(g.u.clone().multiplyScalar(g.u0 + a).addScaledVector(g.v, g.v0 + b).addScaledVector(g.normal, g.fondo)).project(v.cam)
          return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight]
        })
        return q.map((p) => p.map(Math.round))
      })
    })
    const vaivenes = { reposo: [0, 0, 0], izq: [0.006, 0.0025, 0.008], der: [-0.006, -0.0025, -0.008] }
    for (const [nombre, [z, x, y]] of Object.entries(vaivenes)) {
      await page.evaluate(async ([z, x, y]) => {
        const camion = window.__vivo.escena.getObjectByName('pantalla-release').parent.parent
        camion.rotation.z = z
        camion.rotation.x = x
        camion.position.y = y
        await new Promise((r) => setTimeout(r, 500))
      }, [z, x, y])
      await page.screenshot({ path: `${base}-mascara-${nombre}.png` })
    }
    await page.addStyleTag({ content: 'body > *:not(canvas):not(#lienzo), main, header, nav, h1, #creditos, #escenas, #acciones { visibility: hidden !important }' })
    await page.evaluate(async () => {
      const malla = window.__vivo.escena.getObjectByName('tablero'), camion = window.__vivo.escena.getObjectByName('pantalla-release').parent.parent
      camion.rotation.set(0, 0, 0)
      camion.position.y = 0
      malla.material.depthTest = false
      malla.renderOrder = 999
      await new Promise((r) => setTimeout(r, 500))
    })
    await page.screenshot({ path: `${base}-mascara-entera.png` })
    datos.rects = rects
  }
  informe.push({ tag: toma.tag, w, ...datos, errores })
  console.log(JSON.stringify(informe.at(-1)))
  await ctx.close()
}
await browser.close()
writeFileSync(join(out, `informe-${tomas[0].tag}.json`), JSON.stringify(informe))
