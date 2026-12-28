import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer, get } from 'node:http'
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliDecompressSync } from 'node:zlib'

const script = fileURLToPath(new URL('../scripts/servir-dist.mjs', import.meta.url))

const puertoLibre = async () => {
  const server = createServer()
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  const port = server.address().port
  await new Promise((ok, fail) => server.close((e) => e ? fail(e) : ok()))
  return port
}

const pedirBr = (port) => new Promise((ok, fail) => {
  get(`http://127.0.0.1:${port}/juego.js`, { headers: { 'accept-encoding': 'br' } }, (res) => {
    const partes = []
    res.on('data', (parte) => partes.push(parte))
    res.on('end', () => {
      try {
        assert.equal(res.headers['content-encoding'], 'br')
        ok(brotliDecompressSync(Buffer.concat(partes)).toString())
      } catch (e) { fail(e) }
    })
  }).on('error', fail)
})

test('Brotli cache serves rewritten dist files', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'servir-dist-'))
  const juego = join(dir, 'juego.js')
  writeFileSync(juego, 'old text')
  const inicial = Math.floor(Date.now() / 1000) - 5
  utimesSync(juego, inicial, inicial)
  const port = await puertoLibre()
  const server = spawn(process.execPath, [script, dir, String(port)], { stdio: ['ignore', 'pipe', 'pipe'] })
  let salida = '', error = ''
  server.stdout.setEncoding('utf8').on('data', (s) => { salida += s })
  server.stderr.setEncoding('utf8').on('data', (s) => { error += s })
  t.after(() => {
    if (server.exitCode === null) server.kill()
    rmSync(dir, { recursive: true, force: true })
  })
  await new Promise((ok, fail) => {
    const check = () => {
      if (salida.includes(`127.0.0.1:${port}/`)) ok()
      else if (server.exitCode !== null) fail(new Error(error || `server exited ${server.exitCode}`))
    }
    server.stdout.on('data', check)
    server.once('error', fail)
    server.once('exit', check)
    check()
  })

  assert.equal(await pedirBr(port), 'old text')
  writeFileSync(juego, 'new text')
  utimesSync(juego, inicial + 2, inicial + 2)
  assert.equal(await pedirBr(port), 'new text')
})
