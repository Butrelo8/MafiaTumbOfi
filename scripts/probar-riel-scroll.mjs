#!/usr/bin/env node
// Build and serve dist, then: PW=<playwright-core> node scripts/probar-riel-scroll.mjs <url> [chromium]
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW || 'playwright-core')
const [url = 'http://127.0.0.1:4619/escena/', executablePath = '/snap/bin/chromium'] = process.argv.slice(2)
const browser = await chromium.launch({ executablePath, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const ctx = await browser.newContext({ viewport: { width: 480, height: 360 } })
const page = await ctx.newPage()
page.setDefaultTimeout(20000)
const errors = []
page.on('pageerror', e => errors.push(e.message))
try {
  await page.addInitScript(() => {
    window.__paint = null
    new PerformanceObserver(list => {
      const fcp = list.getEntries().find(e => e.name === 'first-contentful-paint')
      if (fcp) window.__paint = fcp.startTime
    }).observe({ type: 'paint', buffered: true })
  })
  let release
  const held = new Promise(resolve => { release = resolve })
  let started
  const sceneRequested = new Promise(resolve => { started = resolve })
  await page.route('**/vivo/escena.glb', async route => { started(); await held; await route.continue() })
  console.log('Loading page')
  await page.goto(url, { waitUntil: 'load' })
  console.log('Page loaded')
  await sceneRequested
  console.log('Scene request held')
  assert.ok(await page.evaluate(() => window.__paint > 0), 'first paint precedes the GLB request')
  assert.equal(await page.evaluate(() => document.documentElement.dataset.listo), undefined, 'scene still held')
  for (const selector of ['h1', '#escenas', '#cabina h2']) {
    assert.ok(await page.locator(selector).isVisible(), selector + ' visible before scene')
    assert.equal(await page.locator(selector).evaluate(el => !!el.closest('[inert]')), false)
  }
  assert.deepEqual(await page.locator('main section h2').allTextContents(), ['Música', 'Redes', 'Videos', 'La banda', 'Dónde andamos', 'Contratación'])
  assert.deepEqual(await page.locator('main section > a').evaluateAll(links => links.map(a => a.getAttribute('href'))), ['#caja', '#pantalla', '#banda', '#gira', '#placa', '#fin'])
  await page.locator('#p-caja').click()
  await page.waitForFunction(() => location.hash === '#caja' && Math.abs(scrollY - document.querySelector('#caja').offsetTop) < 2)
  await page.locator('#caja a').focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => location.hash === '#pantalla' && Math.abs(scrollY - document.querySelector('#pantalla').offsetTop) < 2)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'pantalla', 'skip places focus at the next section')
  await page.goBack()
  await page.waitForFunction(() => location.hash === '#caja' && Math.abs(scrollY - document.querySelector('#caja').offsetTop) < 2)
  await page.goForward()
  await page.waitForFunction(() => location.hash === '#pantalla' && Math.abs(scrollY - document.querySelector('#pantalla').offsetTop) < 2)
  const ids = ['cabina', 'caja', 'pantalla', 'banda', 'gira', 'placa']
  await page.locator('#p-cabina').click()
  for (let i = 0; i < ids.length; i++) {
    const target = ids[i + 1] || 'fin'
    await page.locator('#' + ids[i] + ' a').focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction(target => location.hash === '#' + target && document.activeElement.id === target, target)
    if (target !== 'fin') await page.waitForFunction(target => Math.abs(scrollY - document.getElementById(target).offsetTop) < 2, target)
  }
  await page.locator('#p-pantalla').click()
  await page.waitForFunction(() => location.hash === '#pantalla' && Math.abs(scrollY - document.querySelector('#pantalla').offsetTop) < 2)
  console.log('Early navigation passed; releasing scene')
  release()
  await page.waitForFunction(() => document.documentElement.dataset.listo === '1', null, { timeout: 180000 })
  const rail = async (id, i) => {
    await page.waitForFunction(({id, i}) => {
      const e = document.querySelector('#' + id), s = window.__vivo?.estado()
      return s && Math.abs(scrollY - e.offsetTop) < 2 && Math.abs(s.objetivo - i) < .01 && Math.abs(s.progreso - i) < .08 && s.actual === i
    }, {id, i}, { timeout: 90000, polling: 200 })
    console.log('Rail reached:', id)
  }
  console.log('First frame drawn')
  await rail('pantalla', 2) // The pre-load navigation survives scene initialization.
  await page.locator('#p-pantalla').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'p-banda')
  assert.equal(await page.evaluate(() => location.hash), '#banda')
  await rail('banda', 3)
  await page.keyboard.press('ArrowLeft')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'p-pantalla')
  await rail('pantalla', 2)
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'p-banda')
  await page.goto(new URL('#gira', url).href, { waitUntil: 'load' })
  await page.reload({ waitUntil: 'load' })
  await page.waitForFunction(() => document.documentElement.dataset.listo === '1', null, { timeout: 180000 })
  await rail('gira', 4)
  for (const [i, id] of ids.entries()) {
    await page.locator('#p-' + id).click()
    await rail(id, i)
  }
  await page.goBack()
  await page.waitForFunction(() => location.hash === '#gira')
  await rail('gira', 4)
  await page.goForward()
  await page.waitForFunction(() => location.hash === '#placa')
  await rail('placa', 5)
  await page.locator('#placa a').focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => location.hash === '#fin' && document.activeElement.id === 'fin')
  assert.deepEqual(errors, [])
  console.log('PASS: first paint, pre-load scroll, headings, six skips, Tab/arrows, hash/history and rail progress')
} finally {
  await ctx.close()
  await browser.close()
}
