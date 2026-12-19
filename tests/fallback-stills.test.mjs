import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const escena = readFileSync(new URL('src/pages/escena.astro', root), 'utf8')
const vivo = readFileSync(new URL('src/scripts/vivoSecciones.ts', root), 'utf8')
const blender = readFileSync(new URL('blender/estaciones_stills.py', root), 'utf8')
const camaras = JSON.parse(readFileSync(new URL('docs/wayfinder/escenas/assets/19-stills/cameras.json', root), 'utf8')).stills

test('los cuatro fallbacks usan el orden de cámaras aprobado y crops responsivos', () => {
  const mapa = [...escena.matchAll(/\['(cabina|banda|caja|gira)',\s*'[^']+',\s*(\d)\]/g)].map((m) => [m[1], Number(m[2])])
  assert.deepEqual(mapa, [['cabina', 1], ['banda', 2], ['caja', 3], ['gira', 4]])

  for (const key of [
    '19-r3-inside-b-v', '19-r3-inside-b-h', '19-r3-front-b-v', '19-r3-front-b-h',
    '19-stop2-techo-v', '19-stop2-techo-h', '19-r3-rear-b-v', '19-r3-rear-b-h',
  ]) {
    assert.ok(camaras[key], `missing approved camera ${key}`)
  }
  for (const n of [1, 2, 3, 4]) for (const format of ['v', 'h']) {
    assert.ok(existsSync(new URL(`public/prototipo/r3-${n}-${format}.webp`, root)))
  }
  assert.match(escena, /min-width: 601px/)
  assert.match(escena, /r3-' \+ still \+ '-h\.webp/)
  assert.match(escena, /r3-' \+ still \+ '-v\.webp/)
  assert.match(escena, /r3-1-h\.webp/)
  assert.match(escena, /r3-1-v\.webp/)
  assert.match(escena, /\.sin-webgl \.still \{ display: block; \}/)
  assert.match(vivo, /classList\.add\('sin-webgl'\)/)
  assert.doesNotMatch(vivo, /prototipo\/bucle\.mp4/)
})

test('los stills se renderizan con luz nocturna y llevan la placa de Veracruz en rear B', () => {
  assert.match(blender, /sc\.render\.engine = "CYCLES"/)
  assert.doesNotMatch(blender, /BLENDER_WORKBENCH/)
  assert.match(blender, /placa-veracruz\.webp/)
  assert.match(blender, /crear_luz\("luz_domo", "POINT"/)
  assert.match(blender, /crear_luz\(f"faro_\{i\}", "SPOT"/)
})
