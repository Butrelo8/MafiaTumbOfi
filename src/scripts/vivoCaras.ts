import { LoadingManager, RGBAFormat, type Mesh, type MeshStandardMaterial, type Object3D, type Texture, type WebGLRenderer } from 'three'
import type { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import js from 'three/examples/jsm/libs/basis/basis_transcoder.js?url&no-inline'
import wasm from 'three/examples/jsm/libs/basis/basis_transcoder.wasm?url&no-inline'

/** The riders' materials under `grupo`. */
function materialesCaras(grupo: Object3D) {
  const materiales = new Set<MeshStandardMaterial>()
  grupo.traverse((o) => {
    const m = (o as Mesh).material as MeshStandardMaterial | undefined
    if (m?.name?.startsWith('tripo_material_')) materiales.add(m)
  })
  return [...materiales]
}

/** Every texture they draw with: colour, and on desktop normal and occlusion-roughness (one texture in two slots). */
function mapasCaras(grupo: Object3D) {
  const mapas = new Set<Texture>()
  for (const m of materialesCaras(grupo)) for (const mapa of [m.map, m.normalMap, m.roughnessMap, m.aoMap]) if (mapa) mapas.add(mapa)
  return [...mapas]
}

/** A phone takes its own light file (colour only: it draws the cast unlit). A desktop takes the KTX2 one, or its WebP twin when
 * KTX2 cannot be used (or with `?caras=webp`). */
export async function cargarCaras(renderer: WebGLRenderer, draco: DRACOLoader, telefono: boolean, webp: boolean) {
  const loader = new GLTFLoader().setDRACOLoader(draco)
  if (telefono) return loader.loadAsync('/vivo/reparto.glb')
  if (!webp) {
    const manager = new LoadingManager().setURLModifier((url) =>
      url === 'basis_transcoder.js' ? js : url === 'basis_transcoder.wasm' ? wasm : url)
    const ktx = new KTX2Loader(manager).setWorkerLimit(2).detectSupport(renderer)
    try {
      if (Object.values(ktx.workerConfig).some(Boolean)) {
        const reparto = await loader.setKTX2Loader(ktx).loadAsync('/vivo/reparto-ktx2.glb')
        const materiales = materialesCaras(reparto.scene)
        // GLTFLoader can return a material with a null map after a decode error.
        if (materiales.length === 4 && materiales.every((m) => [m.map, m.normalMap, m.roughnessMap].every((mapa) => mapa && mapa.format !== RGBAFormat))) return reparto
        console.warn('[vivo] caras: incomplete or uncompressed KTX2, using WebP')
      }
    } catch (e) {
      console.warn('[vivo] caras: KTX2 failed, using WebP', e)
    } finally {
      ktx.dispose()
    }
  }
  return loader.loadAsync('/vivo/reparto-escritorio.glb')
}

export function subirCaras(renderer: WebGLRenderer, grupo: Object3D) {
  const mapas = mapasCaras(grupo)
  const start = performance.now()
  for (const mapa of mapas) renderer.initTexture(mapa)
  performance.measure('vivo:caras-upload', {
    start,
    detail: mapas.map(({ name, format, image, mipmaps }) => ({
      name, format, width: image.width, height: image.height, mipmaps: mipmaps.length,
    })),
  })
}
