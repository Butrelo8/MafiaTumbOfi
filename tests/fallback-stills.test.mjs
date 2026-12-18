import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const escena = readFileSync(new URL('src/pages/escena.astro', root), 'utf8')
const vivo = readFileSync(new URL('src/scripts/vivoSecciones.ts', root), 'utf8')
const blender = readFileSync(new URL('blender/estaciones_stills.py', root), 'utf8')
const generar = readFileSync(new URL('scripts/generar-fallback-stills.sh', root), 'utf8')
const camaras = JSON.parse(readFileSync(new URL('docs/wayfinder/escenas/assets/19-stills/cameras.json', root), 'utf8')).stills

test('los cuatro fallbacks usan el orden de cámaras aprobado y crops responsivos', () => {
  const mapa = [...escena.matchAll(/\['(cabina|caja|gira|placa)',\s*'[^']+',\s*(\d)\]/g)].map((m) => [m[1], Number(m[2])])
  assert.deepEqual(mapa, [['cabina', 1], ['caja', 2], ['gira', 3], ['placa', 4]])

  for (const key of [
    '19-stop1-consola-v', '19-stop1-consola-h', '19-stop2-techo-v', '19-stop2-techo-h',
    '19-stop3-fechas-v', '19-stop3-fechas-h', '19-stop4-trasera-b-v', '19-stop4-trasera-b-h',
  ]) {
    assert.ok(camaras[key], `missing approved camera ${key}`)
    assert.ok(generar.includes(key), `fallback render does not request ${key}`)
  }
  assert.match(escena, /min-width: 601px/)
  assert.match(escena, /parada-' \+ still \+ '-h\.webp/)
  assert.match(escena, /parada-' \+ still \+ '-v\.webp/)
  assert.match(escena, /parada-1-h\.webp/)
  assert.match(escena, /parada-1-v\.webp/)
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
