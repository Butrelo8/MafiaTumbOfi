import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
const pw = createRequire((process.env.PW_DIR || `${homedir()}/cc-out/z-webkit/node_modules`) + '/')('playwright')
export const { webkit } = pw
export const URL_ESCENA = 'https://thiccpc-wsl.tail82d42e.ts.net:4412/escena/'
export const OUT = `${homedir()}/cc-out/mto-t28-webkit`
mkdirSync(OUT, { recursive: true })

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export function stats(a) {
  if (!a.length) return null
  const s = [...a].sort((x, y) => x - y)
  const at = (f) => s[Math.min(s.length - 1, Math.max(0, Math.ceil(f * s.length) - 1))]
  const r = (x) => Math.round(x * 100) / 100
  return { n: s.length, median: r(at(0.5)), p95: r(at(0.95)), max: r(s.at(-1)),
    over33: s.filter((x) => x > 33.3).length, over50: s.filter((x) => x > 50).length, over100: s.filter((x) => x > 100).length,
    fpsMedian: r(1000 / at(0.5)) }
}

// Runs in the page before any script: rAF recorder, resource-byte snapshots at data-listo and 20 s later.
const INIT = () => {
  performance.setResourceTimingBufferSize?.(2000)
  const snap = () => {
    const nav = performance.getEntriesByType('navigation')[0]
    const res = performance.getEntriesByType('resource')
    const sum = (k) => res.reduce((n, e) => n + (e[k] || 0), 0) + (nav ? nav[k] || 0 : 0)
    return { t: performance.now(), wall: Date.now(), requests: res.length + 1, transfer: sum('transferSize'), encoded: sum('encodedBodySize'),
      decoded: sum('decodedBodySize'), zeroTransfer: res.filter((e) => !e.transferSize).length }
  }
  window.__snap = snap
  window.__rec = []
  let prev = null
  const loop = (t) => { if (prev !== null && window.__rec.length < 60000) window.__rec.push([t, t - prev]); prev = t; requestAnimationFrame(loop) }
  requestAnimationFrame(loop)
  new MutationObserver(() => {
    if (document.documentElement?.dataset.listo === '1' && !window.__listo) {
      window.__listo = snap()
      window.__listoDpr = window.__vivo?.dpr
      setTimeout(() => { window.__after20 = snap() }, 20000)
    }
  }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-listo'] })
}

export async function glInfo(browser) {
  const ctx = await browser.newContext()
  const p = await ctx.newPage()
  const r = await p.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl')
    if (!gl) return null
    const e = gl.getExtension('WEBGL_debug_renderer_info')
    return { renderer: gl.getParameter(gl.RENDERER), vendor: gl.getParameter(gl.VENDOR),
      unmasked: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null, version: gl.getParameter(gl.VERSION) }
  })
  await ctx.close()
  return r
}

export const HIDE_CSS = 'img, picture, video { visibility: hidden !important }'

/** One cold load. opts.rest: 20 s at rest after cargado. */
export async function cargaFria(browser, vp, { rest = true, label = '' } = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: vp.width < 700 ? 3 : 1, isMobile: vp.width < 700, hasTouch: vp.width < 700, ignoreHTTPSErrors: false })
  const page = await ctx.newPage()
  await page.addInitScript(INIT)
  const consola = []
  const fase = { v: 'carga' }
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) consola.push({ fase: fase.v, tipo: m.type(), texto: m.text().slice(0, 300) }) })
  page.on('pageerror', (e) => consola.push({ fase: fase.v, tipo: 'pageerror', texto: String(e).slice(0, 300) }))
  const pwReqs = []
  page.on('requestfinished', async (rq) => {
    const wall = Date.now()
    try { const s = await rq.sizes(); pwReqs.push({ url: rq.url().replace(URL_ESCENA.replace('/escena/', ''), ''), wall, body: s.responseBodySize, head: s.responseHeadersSize }) }
    catch (e) { pwReqs.push({ url: rq.url(), wall, err: String(e).slice(0, 80) }) }
  })
  page.on('response', (r) => { if (r.status() >= 400) consola.push({ fase: fase.v, tipo: 'http' + r.status(), texto: r.url() }) })
  page.on('requestfailed', (rq) => consola.push({ fase: fase.v, tipo: 'requestfailed', texto: `${rq.url()} ${rq.failure()?.errorText}` }))
  const wall0 = Date.now()
  const resp = await page.goto(URL_ESCENA, { waitUntil: 'commit', timeout: 60000 })
  const status = resp?.status()
  const out = { label, viewport: vp, status, error: null }
  try {
    await page.waitForFunction(() => document.documentElement.dataset.listo === '1', null, { timeout: 120000, polling: 50 })
  } catch (e) { out.error = 'data-listo never set: ' + String(e).slice(0, 120); out.consola = consola; await ctx.close(); return out }
  const l = await page.evaluate(() => ({ listo: window.__listo, ttff: window.__vivo?.ttff, dpr: window.__listoDpr ?? window.__vivo?.dpr, cargado: window.__vivo?.cargado, telefono: window.__vivo?.telefono, wall: Date.now() }))
  out.tListoMs = l.listo ? Math.round(l.listo.t) : null
  out.tListoWallMs = l.listo ? l.listo.wall - wall0 : null
  out.ttff = l.ttff ? Math.round(l.ttff) : null
  out.dprAtListo = l.dpr
  out.telefono = l.telefono
  out.entry = l.listo && { transfer: l.listo.transfer, encoded: l.listo.encoded, decoded: l.listo.decoded, requests: l.listo.requests, zeroTransfer: l.listo.zeroTransfer }
  const pwEntry = pwReqs.filter((r) => l.listo && r.wall <= l.listo.wall)
  out.entryPlaywright = { requests: pwEntry.length, bodyPlusHeaders: pwEntry.reduce((n, r) => n + (r.body || 0) + (r.head || 0), 0), body: pwEntry.reduce((n, r) => n + (r.body || 0), 0) }
  try {
    await page.waitForFunction(() => window.__vivo?.cargado === true, null, { timeout: 90000, polling: 100 })
  } catch (e) { out.error = 'cargado never true: ' + String(e).slice(0, 100) }
  out.tCargadoMs = await page.evaluate(() => Math.round(performance.now()))
  fase.v = 'reposo'
  if (rest) {
    const i0 = await page.evaluate(() => ({ n: window.__vivo.frameMs.length, r: window.__rec.length, t: performance.now() }))
    await sleep(20000)
    const r = await page.evaluate(([n0, r0]) => {
      const v = window.__vivo
      const fm = v.frameMs.length >= n0 ? v.frameMs.slice(n0) : null // null: the page reset the array (> 4000)
      return { frameMs: fm, rec: window.__rec.slice(r0).map((x) => x[1]), dpr: v.dpr, sondeo: v.sondeo, calls: v.calls, tris: v.tris,
        renderMs: v.renderMs.length >= n0 ? v.renderMs.slice(n0) : null, estado: v.estado() }
    }, [i0.n, i0.r])
    out.reposo = { vivoFrameMs: stats(r.frameMs || []), resetPorLaPagina: r.frameMs === null, rafPropio: stats(r.rec), renderMs: r.renderMs && stats(r.renderMs),
      dprFinal: r.dpr, sondeo: r.sondeo, calls: r.calls, tris: r.tris, actual: r.estado.actual, alcance: r.estado.alcance }
  }
  if (!rest) await sleep(3500)
  // caras-upload stutter, from the page's own frame recorder
  const up = await page.evaluate(() => {
    const m = performance.getEntriesByName('vivo:caras-upload')[0]
    const rec = window.__rec, ls = window.__listo?.t ?? 0
    const lon = (a, b) => { let mx = null; for (const [t, dt] of rec) if (t >= a && t <= b && (!mx || dt > mx.dt)) mx = { t: Math.round(t), dt: Math.round(dt * 10) / 10 }; return mx }
    return { entry: m ? { start: Math.round(m.startTime), duration: Math.round(m.duration * 10) / 10, detail: m.detail } : null,
      within3s: m ? lon(m.startTime, m.startTime + 3000) : null,
      listoToCargado: lon(ls, performance.now()), cargadoT: Math.round(performance.now()) }
  })
  out.upload = up
  // after-frame bytes: snapshot taken in-page 20 s after data-listo; wait if the rest window was short
  const a = await page.waitForFunction(() => window.__after20, null, { timeout: 30000 }).then(() => page.evaluate(() => window.__after20)).catch(() => null)
  const fin = await page.evaluate(() => window.__snap())
  out.after20 = a && { transfer: a.transfer, encoded: a.encoded, decoded: a.decoded, requests: a.requests, zeroTransfer: a.zeroTransfer }
  out.afterFin = { transfer: fin.transfer, encoded: fin.encoded, requests: fin.requests, tMs: Math.round(fin.t) }
  out.fases = await page.evaluate(() => Object.fromEntries(Object.entries(window.__vivo.fases).map(([k, v]) => [k, Math.round(v)])))
  out.consola = consola
  out.page = page; out.ctx = ctx; out.faseRef = fase
  return out
}

export function save(name, obj) { writeFileSync(`${OUT}/${name}`, JSON.stringify(obj, null, 2)); console.log('saved', name) }
export function limpiar(o) { const { page, ctx, faseRef, ...r } = o; return r }
