/** Drop nodes outside every scene tree without changing any bytes after the JSON chunk. */
export function pruneGlbNodes(glb) {
  if (glb.toString('ascii', 0, 4) !== 'glTF' || glb.readUInt32LE(4) !== 2 || glb.readUInt32LE(8) !== glb.length) {
    throw new Error('expected a complete glTF 2.0 binary')
  }
  const jsonLength = glb.readUInt32LE(12)
  if (glb.readUInt32LE(16) !== 0x4e4f534a || 20 + jsonLength > glb.length) throw new Error('missing GLB JSON chunk')
  const json = JSON.parse(glb.toString('utf8', 20, 20 + jsonLength))
  if ((json.skins?.length ?? 0) || (json.animations?.length ?? 0)) throw new Error('node pruning does not support skins or animations')
  if (json.nodes.some((node) => node.extensions) || json.scenes.some((scene) => scene.extensions)) {
    throw new Error('node pruning does not support node or scene extensions')
  }

  const reachable = new Set()
  const visit = (index) => {
    if (!Number.isInteger(index) || index < 0 || index >= json.nodes.length) throw new Error(`invalid node index: ${index}`)
    if (reachable.has(index)) return
    reachable.add(index)
    for (const child of json.nodes[index].children ?? []) visit(child)
  }
  for (const scene of json.scenes) for (const root of scene.nodes ?? []) visit(root)

  const remap = new Map([...reachable].sort((a, b) => a - b).map((old, next) => [old, next]))
  const nodes = [...remap.keys()].map((old) => {
    const node = json.nodes[old]
    if (node.children) node.children = node.children.map((child) => remap.get(child))
    return node
  })
  for (const scene of json.scenes) scene.nodes = (scene.nodes ?? []).map((root) => remap.get(root))
  json.nodes = nodes

  const text = Buffer.from(JSON.stringify(json))
  const padding = (4 - text.length % 4) % 4
  const chunk = Buffer.alloc(text.length + padding, 0x20)
  text.copy(chunk)
  const header = Buffer.alloc(20)
  glb.copy(header, 0, 0, 12)
  header.writeUInt32LE(chunk.length, 12)
  header.writeUInt32LE(0x4e4f534a, 16)
  const tail = glb.subarray(20 + jsonLength)
  const output = Buffer.concat([header, chunk, tail])
  output.writeUInt32LE(output.length, 8)
  return output
}
