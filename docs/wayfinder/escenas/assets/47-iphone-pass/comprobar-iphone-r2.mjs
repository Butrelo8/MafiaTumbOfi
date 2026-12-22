// Phone layout check and captures: node <this file> <built preview /escena/>.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const out = fileURLToPath(new URL('.', import.meta.url))
const url = process.argv[2]
if (!url) throw new Error('usage: node comprobar-iphone-r2.mjs <preview /escena/>')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

try {
  for (const [width, height] of [[390, 700], [390, 844], [360, 640]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    const page = await context.newPage()
    page.setDefaultTimeout(240000)
    const bakes = []
    page.on('request', (request) => { if (/cabina-horno-[pd]\.bin$/.test(request.url())) bakes.push(new URL(request.url()).pathname) })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => window.__vivo?.ttff > 0, null, { timeout: 240000 })
    await page.waitForFunction(() => getComputedStyle(document.getElementById('lienzo')).opacity === '1', null, { timeout: 240000 })
    await page.waitForFunction(() => window.__vivo.escena.getObjectByName('pantalla-release')?.parent, null, { timeout: 240000 })
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(() => {
      window.__iphoneCardBox = () => {
        const card = window.__vivo.escena.getObjectByName('pantalla-release')
        if (!card) return null
        card.updateWorldMatrix(true, false)
        const camera = window.__vivo.cam
        camera.updateMatrixWorld(true)
        const position = card.geometry.attributes.position
        const world = card.matrixWorld.elements, view = camera.matrixWorldInverse.elements, projection = camera.projectionMatrix.elements
        const transform = (m, p) => [
          m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12] * p[3],
          m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13] * p[3],
          m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14] * p[3],
          m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15] * p[3],
        ]
        const xs = [], ys = []
        for (let i = 0; i < position.count; i++) {
          const p = transform(projection, transform(view, transform(world, [position.getX(i), position.getY(i), position.getZ(i), 1])))
          if (p[3] <= 0) continue
          xs.push((p[0] / p[3] + 1) * innerWidth / 2); ys.push((1 - p[1] / p[3]) * innerHeight / 2)
        }
        return xs.length ? { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) } : null
      }
    })
    assert.equal(await page.evaluate(() => window.__vivo.telefono), true, `${width}x${height}: phone tier`)
    assert.ok(bakes.includes('/vivo/cabina-horno-p.bin'), `${width}x${height}: phone bake requested (${bakes})`)

    for (let stop = 0; stop < 4; stop++) {
      if (stop) {
        const top = await page.locator('main section').nth(stop).evaluate((section) => section.offsetTop)
        await page.evaluate((y) => window.scrollTo(0, y), top)
        await page.waitForFunction((i) => {
          const s = window.__vivo?.estado()
          return s && s.actual === i && Math.abs(s.progreso - i) < 0.001
        }, stop, { timeout: 240000 })
      }
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const layout = await page.evaluate(() => {
        const rect = (el) => {
          const r = el.getBoundingClientRect()
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
        }
        const textBox = (el) => { const r = document.createRange(); r.selectNodeContents(el); return rect(r) }
        const nav = document.getElementById('escenas'), title = document.querySelectorAll('.encabezado-parada')[window.__vivo.estado().actual]
        const heading = title.querySelector('h2'), skip = title.querySelector('.salto')
        const controls = [...document.querySelectorAll('a, button')].filter((el) => !nav.contains(el) && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
        return {
          nav: rect(nav), heading: rect(heading), skip: rect(skip),
          headingText: textBox(heading), skipText: textBox(skip),
          header: [...document.querySelectorAll('#acciones a, #acciones button')].map((el) => ({ box: rect(el), text: textBox(el) })),
          controls: controls.map((el) => ({ text: el.textContent.trim(), box: rect(el) })),
          body: window.__vivo.estado().actual === 3 ? rect(document.querySelector('#gira .cuerpo')) : null,
          stop1Panel: window.__vivo.estado().actual === 0 ? rect(document.querySelector('#cabina .cuerpo')) : null,
          card: window.__vivo.estado().actual === 0 ? window.__iphoneCardBox() : null,
          viewport: { width: innerWidth, height: innerHeight },
        }
      })
      console.log(JSON.stringify({ width, height, stop: stop + 1, ...layout }))

      const rowDelta = Math.abs((layout.heading.top + layout.heading.bottom - layout.skip.top - layout.skip.bottom) / 2)
      assert.ok(rowDelta <= 1, `${width}x${height} stop ${stop + 1}: heading and skip share a row (${rowDelta.toFixed(1)}px)`)
      for (const control of layout.header) {
        const boxCenter = (control.box.top + control.box.bottom) / 2
        const textCenter = (control.text.top + control.text.bottom) / 2
        assert.ok(Math.abs(boxCenter - textCenter) <= 1, `${width}x${height}: header label ${Math.abs(boxCenter - textCenter).toFixed(1)}px off-center`)
      }
      for (const control of layout.controls) assert.ok(!overlaps(control.box, layout.nav), `${width}x${height} stop ${stop + 1}: ${control.text} overlaps nav`)
      if (stop === 3) assert.ok(layout.body.bottom <= layout.nav.top, `${width}x${height}: stop 4 body sits above nav`)
      if (stop === 0) {
        assert.ok(layout.card, `${width}x${height}: release card projection exists`)
        assert.ok(!overlaps(layout.stop1Panel, layout.card), `${width}x${height}: stop 1 panel overlaps release card`)
        if (width === 390) assert.ok(layout.card.left >= 0 && layout.card.right <= width && layout.card.top >= 0 && layout.card.bottom <= height,
          `${width}x${height}: release card is fully visible`)
      }
      await page.screenshot({ path: join(out, `${width}x${height}-stop${stop + 1}.png`) })
    }
    await context.close()
  }
  console.log('ALL PASS')
} finally {
  await browser.close()
}
