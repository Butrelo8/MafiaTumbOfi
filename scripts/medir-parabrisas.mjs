// Ticket 44: how much of the windshield crop is the band? Counts pixels where hiding the cast (the skinned meshes) changes any RGB
// channel by more than 8/255 (Astra's method, docs/wayfinder/escenas/assets/40-mejoras-astra-r2.md section 2), at stop 2, and saves a small JPG.
// node scripts/medir-parabrisas.mjs <url> <output directory> [label]    e.g. http://127.0.0.1:4781/escena/ docs/.../assets/44-windshield after
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const [url, out, label = 'after'] = process.argv.slice(2)
if (!url || !out) throw new Error('usage: node scripts/medir-parabrisas.mjs <url> <output directory> [label]')
mkdirSync(out, { recursive: true })
const timeouts = { timeout: 240000, polling: 100 }
// windshield crops in CSS px, from the owner-reviewed round: [x0, y0, x1, y1]
const RECORTES = { 390: [84, 373, 263, 432], 1440: [418, 310, 890, 450] }
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const resultado = {}
for (const width of [390, 1440]) {
  const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 900 : 844 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  page.setDefaultTimeout(240000)
  page.on('pageerror', (e) => console.log('pageerror', e.message))
  await page.route('**/wa/**', (r) => r.abort())
  await page.goto(`${url}?f=0`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__vivo?.ttff > 0, null, timeouts)
  await page.evaluate(() => { const s = document.querySelectorAll('main section'); scrollTo(0, s[1].offsetTop) })
  await page.waitForFunction(() => { const s = window.__vivo.estado(); return s.actual === 1 && s.reposo && s.listo.reparto === 'listo' && s.listo.exterior === 'listo' }, null, timeouts)
  const cuadros = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  await cuadros()
  const [x0, y0, x1, y1] = RECORTES[width]
  const clip = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
  const con = await page.screenshot({ clip })
  await page.screenshot({ path: `${out}/${label}-${width}.jpg`, type: 'jpeg', quality: 70 })
  await page.evaluate(() => window.__vivo.escena.traverse((o) => { if (o.isSkinnedMesh) { o.userData.vis = o.visible; o.visible = false } }))
  await cuadros()
  const sin = await page.screenshot({ clip })
  await page.evaluate(() => window.__vivo.escena.traverse((o) => { if (o.isSkinnedMesh) o.visible = o.userData.vis }))
  const cambiados = await page.evaluate(async ([a, b]) => {
    const px = async (s) => { const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()), c = new OffscreenCanvas(bm.width, bm.height).getContext('2d'); c.drawImage(bm, 0, 0); return c.getImageData(0, 0, bm.width, bm.height).data }
    const [p, q] = [await px(a), await px(b)]
    let n = 0
    for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 8) n++
    return n
  }, [con.toString('base64'), sin.toString('base64')])
  const total = clip.width * clip.height
  resultado[width] = { pixeles: total, cambiados, porcentaje: +(100 * cambiados / total).toFixed(1) }
  writeFileSync(`${out}/${label}-${width}-recorte-con.png`, con)
  writeFileSync(`${out}/${label}-${width}-recorte-sin.png`, sin)
  await context.close()
}
await browser.close()
console.log(JSON.stringify(resultado))
