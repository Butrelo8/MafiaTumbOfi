import { webkit, cargaFria, glInfo, save, limpiar, stats, sleep, HIDE_CSS, OUT } from './lib.mjs'
const b = await webkit.launch()
const res = { when: new Date().toISOString(), webkit: b.version() }
const o = await cargaFria(b, { width: 390, height: 844 }, { label: '390 scroll run', rest: false })
const { page, ctx, faseRef } = o
res.carga = limpiar(o)
if (o.error) { save('results-b.json', res); await b.close(); process.exit(0) }
await sleep(3000)
const geo = await page.evaluate(() => ({ tops: [...document.querySelectorAll('main section')].map((s) => s.offsetTop), ids: [...document.querySelectorAll('main section')].map((s) => s.id),
  fondo: document.documentElement.scrollHeight - innerHeight, scrollY, imgs: document.querySelectorAll('img,picture,video').length }))
res.geo = geo
console.log(JSON.stringify(geo))
res.wheelFunciona = false // Playwright: mouse.wheel is not supported in mobile WebKit; the page scrolls natively, so scrollTo driven from rAF stands in
const tops = geo.tops, objetivos = [0, 1, 2, 3, 2, 1, 0].map((i) => Math.min(tops[i] ?? 0, geo.fondo))
const TOTAL = 20000, metodo = 'scrollTo por rAF en la página (instant, 60 Hz)'
async function pasada(nombre) {
  faseRef.v = nombre
  const i0 = await page.evaluate(() => ({ n: window.__vivo.frameMs.length, r: window.__rec.length }))
  const ruta = await page.evaluate(([objs, total]) => new Promise((fin) => {
    const tramo = total / (objs.length - 1), t0 = performance.now(), llegadas = []
    let leg = 0
    const paso = (t) => {
      const e = t - t0
      if (e >= total) { scrollTo({ top: objs.at(-1), behavior: 'instant' }); llegadas.push({ leg: leg + 1, objetivo: objs[leg + 1], llegó: Math.round(scrollY) }); return fin(llegadas) }
      const k = Math.floor(e / tramo), p = (e - k * tramo) / tramo
      if (k > leg) { llegadas.push({ leg: leg + 1, objetivo: objs[leg + 1], llegó: Math.round(scrollY) }); leg = k }
      const u = Math.min(1, p / 0.6), f = u * u * (3 - 2 * u)
      scrollTo({ top: objs[k] + (objs[k + 1] - objs[k]) * f, behavior: 'instant' })
      requestAnimationFrame(paso)
    }
    requestAnimationFrame(paso)
  }), [objetivos, TOTAL])
  const r = await page.evaluate(([n0, r0]) => {
    const v = window.__vivo, rec = window.__rec.slice(r0)
    return { frameMs: v.frameMs.length >= n0 ? v.frameMs.slice(n0) : null, rec, t0: rec[0]?.[0], dpr: v.dpr, sondeo: v.sondeo, calls: v.calls, tris: v.tris, estado: v.estado() }
  }, [i0.n, i0.r])
  const tramo = TOTAL / (objetivos.length - 1)
  const largos = r.rec.filter((x) => x[1] > 50).map((x) => ({ msDesdeInicio: Math.round(x[0] - r.t0), tramo: Math.min(objetivos.length - 1, Math.floor((x[0] - r.t0) / tramo) + 1), dt: Math.round(x[1]) }))
  return { metodo, ruta, vivoFrameMs: stats(r.frameMs || []), resetPorLaPagina: r.frameMs === null, rafPropio: stats(r.rec.map((x) => x[1])),
    framesMayoresDe50ms: largos, dprFinal: r.dpr, sondeo: r.sondeo, calls: r.calls, tris: r.tris, alcance: r.estado.alcance }
}
res.scroll = await pasada('scroll')            // first pass: the cuts (exterior, camino) are brought in as stops are reached
await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await sleep(2000)
res.scrollSegunda = await pasada('scroll2')    // second pass: everything already loaded
faseRef.v = 'post'
res.consolaScroll = o.consola.filter((c) => c.fase.startsWith('scroll'))
save('results-b.json', res)

// screenshots: unmeasured pass; images hidden first
await page.evaluate(() => scrollTo(0, 0)); await sleep(2500)
await page.addStyleTag({ content: HIDE_CSS })
const fotos = []
for (let i = 0; i < tops.length; i++) {
  const meta = Math.min(tops[i], geo.fondo)
  const a = await page.evaluate(() => scrollY), pasos = 12
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), meta)
  await sleep(3000)
  const e = await page.evaluate(() => ({ y: scrollY, actual: window.__vivo.estado().actual }))
  const f = `390-stop${i + 1}.png`
  await page.screenshot({ path: `${OUT}/${f}` })
  fotos.push({ f, ...e })
}
res.fotos = fotos
res.consolaTotal = o.consola
save('results-b.json', res)
await ctx.close(); await b.close()
