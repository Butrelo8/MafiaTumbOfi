import { webkit, cargaFria, glInfo, save, limpiar } from './lib.mjs'
const b = await webkit.launch()
const res = { when: new Date().toISOString(), webkit: b.version(), gl: await glInfo(b), runs: [] }
for (let i = 0; i < 3; i++) {
  const o = await cargaFria(b, { width: 390, height: 844 }, { label: `390 run ${i + 1}` })
  await o.ctx?.close()
  res.runs.push(limpiar(o)); console.log(JSON.stringify(limpiar(o)).slice(0, 600))
  save('results-a.json', res)
}
await b.close()
