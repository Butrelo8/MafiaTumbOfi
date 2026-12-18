#!/usr/bin/env node
// Ticket 29 round 2: what the page shows on its first frame (no environment yet) and once the night map is applied, at the opening key.
//   node ambiente-primer.mjs <base> <390|1440>   -> <ancho>-29r2-primer-frame.png, <ancho>-29r2-con-mapa.png (full #lienzo, cast frozen ?f=0)
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const aqui = dirname(fileURLToPath(import.meta.url))
const [base, ancho = '390'] = process.argv.slice(2)
const ctx = ancho === '390' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const c = await nav.newContext(ctx)
const p = await c.newPage()
await p.route('**/wa/**', (r) => r.fulfill({ status: 200, contentType: 'text/plain', body: 'stub' }))
await p.goto(`${base}/escena/?f=0`, { waitUntil: 'commit' })
await p.waitForFunction(() => document.documentElement.dataset.listo === '1', null, { timeout: 900000, polling: 100 })
const antes = await p.evaluate(() => !!window.__vivo.escena.environment)
await p.locator('#lienzo').screenshot({ timeout: 240000, path: `${aqui}/${ancho}-29r2-primer-frame.png`, type: 'png' })
await p.waitForFunction(() => window.__vivo.escena.environment, null, { timeout: 900000, polling: 100 })
await p.waitForTimeout(3000)
await p.locator('#lienzo').screenshot({ timeout: 240000, path: `${aqui}/${ancho}-29r2-con-mapa.png`, type: 'png' })
console.log(JSON.stringify({ ancho, ambiente_en_el_primer_frame: antes }))
await nav.close()
