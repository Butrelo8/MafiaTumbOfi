import { test } from 'node:test'
import assert from 'node:assert/strict'
import { separarSolicitudes } from '../scripts/medir-peso.mjs'

test('suma bytes por solicitud y los separa en el corte del primer frame', () => {
  const resultado = separarSolicitudes([
    { id: 1, url: '/escena.glb', method: 'GET', partes: [{ timestamp: 1, bytes: 100 }, { timestamp: 2, bytes: 40 }] },
    { id: 2, url: '/index.html', method: 'GET', partes: [{ timestamp: 1.5, bytes: 20 }, { timestamp: 1.6, bytes: 5 }] },
    { id: 3, url: '/suelo.webp', method: 'GET', partes: [{ timestamp: 2, bytes: 80 }] },
  ], 1.5)

  assert.equal(resultado.entrada, 120)
  assert.equal(resultado.despues, 125)
  assert.deepEqual(resultado.filas.map(({ id, entrada, despues, total }) => [id, entrada, despues, total]), [
    [1, 100, 40, 140],
    [3, 0, 80, 80],
    [2, 20, 5, 25],
  ])
})
