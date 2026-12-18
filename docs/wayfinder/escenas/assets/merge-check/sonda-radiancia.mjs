// probe: radiance seen by a white diffuse sphere and a chrome sphere under each environment (linear, no tone mapping)
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const base = process.argv[2]
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const c = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
const p = await c.newPage()
await p.route('**/wa/**', (r) => r.fulfill({ status: 200, contentType: 'text/plain', body: 'stub' }))
p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)))
await p.goto(`${base}/escena/?f=0`, { waitUntil: 'commit' })
await p.waitForFunction(() => document.documentElement.dataset.listo === '1', null, { timeout: 600000, polling: 300 })
const r = await p.evaluate(async (urls) => {
  const { T, renderer, HDRL, RoomEnvironment } = window.__vivo.exp
  const pm = new T.PMREMGenerator(renderer)
  const envs = {}
  for (const [k, u] of Object.entries(urls)) envs[k] = await new Promise((ok, no) => new HDRL().load(u, (h) => { const g = new T.PMREMGenerator(renderer); const t = g.fromEquirectangular(h).texture; ok(t) }, undefined, no))
  envs.room = pm.fromScene(new RoomEnvironment(), 0.04).texture
  const rt = new T.WebGLRenderTarget(64, 64, { type: T.FloatType })
  const out = {}
  const cam = new T.PerspectiveCamera(30, 1, 0.1, 100); cam.position.set(0, 0, 5)
  for (const [mname, mat] of [['blanco', new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 })], ['cromo', new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 1 })]]) {
    const sc = new T.Scene(); sc.add(new T.Mesh(new T.SphereGeometry(1, 48, 32), mat))
    for (const [k, tex] of Object.entries(envs)) {
      if (k.endsWith('_src')) continue
      sc.environment = tex; sc.environmentIntensity = 1
      const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(old)
      const px = new Float32Array(64 * 64 * 4); await renderer.readRenderTargetPixelsAsync(rt, 0, 0, 64, 64, px)
      let s = 0, n = 0, top = 0, ft = 0
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4; if (px[i + 3] > 0.5) { const L = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; s += L; n++; if (y > 40) top += L, ft++ } }
      out[`${mname}.${k}`] = { media_disco: +(s / n).toFixed(4), parte_alta: +(top / Math.max(ft, 1)).toFixed(4) }
    }
  }
  return out
}, { street_lamp: '/p512_street_lamp.hdr', preller_drive: '/p512_preller_drive.hdr', narrow_moonlit_road: '/p512_narrow_moonlit_road.hdr', cobblestone_street_night: '/p512_cobblestone_street_night.hdr', shanghai_bund: '/p512_shanghai_bund.hdr', rooftop_night: '/p512_rooftop_night.hdr', hansaplatz: '/p512_hansaplatz.hdr', golden_bay: '/p512_golden_bay.hdr', dik512: '/dik_512.hdr' })
console.log(JSON.stringify(r, null, 1))
await nav.close()
