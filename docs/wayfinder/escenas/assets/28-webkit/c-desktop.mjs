import { webkit, cargaFria, save, limpiar, HIDE_CSS, OUT } from './lib.mjs'
const b = await webkit.launch()
const res = { when: new Date().toISOString(), webkit: b.version(), runs: [] }
const o = await cargaFria(b, { width: 1440, height: 900 }, { label: '1440 run 1' })
if (o.page) { await o.page.addStyleTag({ content: HIDE_CSS }); await o.page.screenshot({ path: `${OUT}/1440-stop1-reposo.png` }); await o.ctx.close() }
res.runs.push(limpiar(o)); save('results-c.json', res)
await b.close()
