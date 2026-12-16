import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

test('los destellos de la gorra se dibujan en una sola llamada', () => {
  const glb = readFileSync(new URL('../public/vivo/reparto.glb', import.meta.url))
  const jsonLength = glb.readUInt32LE(12)
  const { nodes, meshes, materials } = JSON.parse(glb.toString('utf8', 20, 20 + jsonLength))

  const estrellas = nodes.filter((node) => node.name === 'hector_v5_decal_estrellas')
  expect(estrellas).toHaveLength(1)
  expect(estrellas[0].skin).toBeDefined()
  const { primitives } = meshes[estrellas[0].mesh]
  expect(primitives).toHaveLength(1)
  const material = materials[primitives[0].material]
  expect(material.doubleSided ?? false).toBe(false)
  expect(['BLEND', 'MASK']).toContain(material.alphaMode)
})
