#!/usr/bin/env node
// Built preview: node scripts/probar-occlusion-trafico.mjs http://127.0.0.1:4419/escena/
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const url = process.argv[2]
if (!url) throw new Error('usage: node scripts/probar-occlusion-trafico.mjs <preview URL>')
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => scrollTo(0, document.querySelectorAll('main section')[2].offsetTop))
  await page.waitForFunction(() => window.__vivo?.estado().listo.camino === 'listo', null, { timeout: 240000 })
  const result = []
  for (const stop of [0, 1, 2, 3]) {
    await page.evaluate((i) => scrollTo(0, document.querySelectorAll('main section')[i].offsetTop), stop)
    await page.waitForFunction((i) => window.__vivo.estado().actual === i && window.__vivo.estado().reposo, stop, { timeout: 240000 })
    result.push(...await page.evaluate(() => new Promise((resolve) => {
    const instances = []
    window.__vivo.escena.traverse((o) => { if (o.isInstancedMesh && !o.frustumCulled) instances.push(o) })
    requestAnimationFrame(() => {
      const before = instances.map((o) => ({ count: o.count, capacity: o.instanceMatrix.count, version: o.instanceMatrix.version }))
      requestAnimationFrame(() => resolve(before.map((b, i) => ({ ...b, afterCount: instances[i].count, afterVersion: instances[i].instanceMatrix.version }))))
    })
    })))
  }
  const hidden = result.filter((x) => x.count === 0 && x.afterCount === 0)
  const shown = result.filter((x) => x.count > 0 && x.afterCount > 0)
  assert.ok(result.some((x) => x.count < x.capacity), 'traffic outside the view is not submitted')
  assert.ok(shown.length, 'at least one traffic mesh is in view')
  assert.ok(hidden.every((x) => x.afterVersion === x.version), 'fully hidden traffic does not update its instance buffer')
  assert.ok(shown.every((x) => x.afterVersion > x.version), 'visible traffic keeps updating')
  console.log(JSON.stringify({ hidden: hidden.length, shown: shown.length }))
} finally { await browser.close() }
