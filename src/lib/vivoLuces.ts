// The cab lamps have no shadows, so they shine through the roof onto the load: white dots on the inflatable, the cases' lower rails
// burnt into bars. three.js cannot leave a light off one object; the load's materials drop the short-range point lights themselves.
import { ShaderChunk, type Material, type Mesh, type Object3D } from 'three'

/** Metres: the cab lamps and dome reach 1.4-2.5, the street lamps 20. */
export const ALCANCE_CABINA = 3
const LUZ = 'getPointLightInfo( pointLight, geometryPosition, directLight );'

export function sinLamparasCortas(chunk: string) {
  if (!chunk.includes(LUZ)) throw new Error('three changed its point light loop')
  return chunk.replace(LUZ, `${LUZ}
		if ( pointLight.distance > 0.0 && pointLight.distance < ${ALCANCE_CABINA.toFixed(1)} ) directLight.color = vec3( 0.0 );`)
}

/** Takes the cab lamps off every mesh of the roof load `g`, on top of whatever its shader already does. The wheels are in the same
 * file and stay as they are. Run it after the static meshes are merged: the merge makes new materials. */
export function apagarCabinaEnCarga(g: Object3D) {
  const hechos = new Set<Material>()
  const visitar = (o: Object3D) => {
    if (/^(giro_|rueda)/.test(o.name)) return
    const m = (o as Mesh).material
    if ((o as Mesh).isMesh && m) {
      for (const material of [m].flat()) {
        if (hechos.has(material)) continue
        hechos.add(material)
        const antes = material.onBeforeCompile, clave = material.customProgramCacheKey()
        material.onBeforeCompile = (s, r) => {
          antes.call(material, s, r)
          s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', sinLamparasCortas(ShaderChunk.lights_fragment_begin))
        }
        material.customProgramCacheKey = () => 'sin-cabina' + clave
      }
    }
    for (const h of o.children) visitar(h)
  }
  visitar(g)
}
