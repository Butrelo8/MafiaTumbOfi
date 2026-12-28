import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

test('crearProps returns every method escena.ts calls', () => {
  const escena = readFileSync(new URL('../src/scripts/juego/escena.ts', import.meta.url), 'utf8')
  const props = readFileSync(new URL('../src/scripts/juego/props.ts', import.meta.url), 'utf8')
  const usados = new Set([...escena.matchAll(/\bprops\.([\w$]+)\s*\(/g)].map((m) => m[1]))
  const retorno = [...props.matchAll(/return\s*\{([^}]*)\}/gs)].at(-1)?.[1]
  assert.ok(retorno, 'crearProps return object was not found')
  const disponibles = new Set(retorno.split(',').map((miembro) => miembro.trim().split(/[:(]/, 1)[0]))
  assert.deepEqual([...usados].filter((metodo) => !disponibles.has(metodo)), [], 'missing props method')
})
