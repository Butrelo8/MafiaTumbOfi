import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'bun:test'
import { pruneGlbNodes } from '../scripts/prune-glb-nodes.mjs'

const archivos = {
  'parada-cabina': {
    nodos: 68,
    arbol: 'f7788f44eba623696eed6bf0cf3552470df0719615eefb2ab509b530e5bfd1d5',
    bin: '6f1e7a6b824502d612eb882a1326b8df2bbe44390e47b31ca6f91e0589804387',
  },
  'parada-fresa': {
    nodos: 4,
    arbol: '8864855dd0e2df866ee3de4dfd8d9631022697b3f62e13e92765770342dd9e50',
    bin: '8d5e6436d611fea564c16eeea3b7f02f2e8d2b44abd9cf1988fa23253a856d03',
  },
}
const hash = (v) => createHash('sha256').update(v).digest('hex')

function abrir(glb) {
  const largo = glb.readUInt32LE(12)
  return { json: JSON.parse(glb.toString('utf8', 20, 20 + largo)), cola: glb.subarray(20 + largo) }
}

function accesibles(json) {
  const vistos = new Set(), visitar = (i) => {
    if (vistos.has(i)) return
    vistos.add(i)
    for (const hijo of json.nodes[i].children ?? []) visitar(hijo)
  }
  for (const escena of json.scenes) for (const raiz of escena.nodes ?? []) visitar(raiz)
  return vistos
}

function firmaArbol(json) {
  const claves = ['name', 'mesh', 'translation', 'rotation', 'scale', 'matrix', 'camera', 'skin', 'weights']
  const arbol = (i) => {
    const nodo = json.nodes[i]
    return { ...Object.fromEntries(claves.filter((k) => nodo[k] !== undefined).map((k) => [k, nodo[k]])),
      children: (nodo.children ?? []).map(arbol) }
  }
  return hash(JSON.stringify(json.scenes.map((s) => (s.nodes ?? []).map(arbol))))
}

function fixture() {
  const json = { asset: { version: '2.0' }, scenes: [{ nodes: [1, 3] }], scene: 0, nodes: [
    { name: 'dead' }, { name: 'cab', translation: [1, 2, 3], children: [4] },
    { name: 'dead-child' }, { name: 'berry', rotation: [0, 0, 0, 1] },
    { name: 'dash', scale: [2, 1, 1] },
  ] }
  const text = Buffer.from(JSON.stringify(json)), padded = Buffer.alloc((text.length + 3) & ~3, 0x20)
  text.copy(padded)
  const tail = Buffer.from([8, 0, 0, 0, 0x42, 0x49, 0x4e, 0x00, 3, 1, 4, 1, 5, 0, 0, 0])
  const header = Buffer.alloc(20)
  header.write('glTF', 0)
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(header.length + padded.length + tail.length, 8)
  header.writeUInt32LE(padded.length, 12)
  header.writeUInt32LE(0x4e4f534a, 16)
  return Buffer.concat([header, padded, tail])
}

describe('pruneGlbNodes', () => {
  test('remaps only reachable roots and children, keeps transforms, and preserves the binary tail', () => {
    const before = fixture(), source = abrir(before), after = pruneGlbNodes(before), result = abrir(after)
    expect(result.json.scenes[0].nodes).toEqual([0, 1])
    expect(result.json.nodes).toEqual([
      { name: 'cab', translation: [1, 2, 3], children: [2] },
      { name: 'berry', rotation: [0, 0, 0, 1] },
      { name: 'dash', scale: [2, 1, 1] },
    ])
    expect(result.cola).toEqual(source.cola)
    expect(pruneGlbNodes(after)).toEqual(after)
  })

  for (const [nombre, esperado] of Object.entries(archivos)) {
    test(`${nombre} has only reachable nodes and preserves its named scene tree, transforms, and binary bytes`, () => {
      const glb = readFileSync(new URL(`../public/vivo/${nombre}.glb`, import.meta.url)), { json, cola } = abrir(glb)
      expect(json.nodes).toHaveLength(esperado.nodos)
      expect(accesibles(json).size).toBe(json.nodes.length)
      expect(firmaArbol(json)).toBe(esperado.arbol)
      expect(hash(cola)).toBe(esperado.bin)
    })
  }
})
