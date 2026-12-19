#!/usr/bin/env node
// Mac: install Playwright and its WebKit browser, then run:
// node scripts/medir-frame-webkit.mjs https://preview.example/escena/
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'

const url = process.argv[2]
if (!url) throw new Error('usage: node scripts/medir-frame-webkit.mjs <preview URL>')
const require = createRequire(import.meta.url)
const { webkit, devices } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
const browser = await webkit.launch()
try {
  for (const caso of ['cold', 'immediate', 'reverse', 'driving']) {
    const context = await browser.newContext({ ...devices['iPhone 13'] })
    try {
      const page = await context.newPage()
      await page.addInitScript(() => {
        window.__frames = []
        let previous = performance.now()
        function frame(now) { window.__frames.push(now - previous); previous = now; requestAnimationFrame(frame) }
        requestAnimationFrame(frame)
      })
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      let immediateFrames
      if (caso === 'immediate') {
        await page.evaluate(() => new Promise((resolve) => {
          window.__frames.length = 0
          const start = performance.now(), height = document.documentElement.scrollHeight - innerHeight
          function step(now) {
            const p = Math.min(1, (now - start) / 5000)
            scrollTo(0, height * p)
            if (p < 1) requestAnimationFrame(step); else resolve()
          }
          requestAnimationFrame(step)
        }))
        immediateFrames = await page.evaluate(() => [...window.__frames])
      }
      await page.waitForFunction(() => window.__vivo?.cargado, null, { timeout: 180000 })
      if (caso === 'reverse') {
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
        await page.waitForFunction(() => window.__vivo.estado().actual === 3, null, { timeout: 180000 })
      }
      if (caso !== 'cold' && caso !== 'immediate') await page.evaluate(() => { window.__frames.length = 0 })
      if (caso === 'reverse') {
        await page.evaluate(() => new Promise((resolve) => {
          const start = performance.now(), height = document.documentElement.scrollHeight - innerHeight
          function step(now) {
            const p = Math.min(1, (now - start) / 5000)
            scrollTo(0, height * (1 - p))
            if (p < 1) requestAnimationFrame(step); else resolve()
          }
          requestAnimationFrame(step)
        }))
      } else if (caso !== 'immediate') await page.waitForTimeout(10000)
      const frames = (immediateFrames ?? await page.evaluate(() => window.__frames)).filter((n) => n > 0).sort((a, b) => a - b)
      if (!frames.length) throw new Error(`${caso}: no frames`)
      console.log(JSON.stringify({ caso, frames: frames.length, median_ms: frames[Math.floor(frames.length / 2)] }))
    } finally { await context.close() }
  }
} finally { await browser.close() }
