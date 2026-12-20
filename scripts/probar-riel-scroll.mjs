#!/usr/bin/env node
// Retired: scripts/probar-r3.mjs now captures the four stops and keeps the request-failure injections.
// The url must be the scene page (http://host:port/escena/): the home has no scene, so a run against / waits 240 s and times out.
// A full run takes about 15 min on swiftshader.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const [url, output = 'tmp/vivo/19-r3/fixes'] = process.argv.slice(2)
if (!url) throw new Error('usage: node scripts/probar-riel-scroll.mjs <url> [output directory]')
const result = spawnSync(process.execPath, [fileURLToPath(new URL('./probar-r3.mjs', import.meta.url)), url, output], { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
