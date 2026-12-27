#!/usr/bin/env node
// A copy of dist/ to serve, with the other roadside directions beside /juego/ as /juego-a/, /juego-b/ and /juego-c/. They are
// for choosing between: the repo's build only ships /juego/.
//   bun run build && node scripts/juego/variantes.mjs <out_dir>
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { empacar } from '../../src/pages/juego/juego.js.ts'

const [out] = process.argv.slice(2)
if (!out) throw new Error('usage: node scripts/juego/variantes.mjs <out_dir>')
cpSync('dist', out, { recursive: true })
const pagina = readFileSync('dist/juego/index.html', 'utf8')
for (const v of ['a', 'b', 'c']) {
  const dir = join(out, `juego-${v}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), pagina.replace('/juego/juego.js', `/juego-${v}/juego.js`))
  writeFileSync(join(dir, 'juego.js'), await empacar(v))
}
