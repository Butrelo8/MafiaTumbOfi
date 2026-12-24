import { Matrix4, type MeshStandardMaterial, type Object3D, type SkinnedMesh } from 'three'

/** The driver's moustache: a cab lamp grazes its upper edge and the hair-to-skin seam glints as a row of light dots. The dark
 * texels of the moustache take no direct specular (diffuse and the environment's sheen stay, so it keeps its shape). The band
 * is measured in the head bone's own space, above the goatee and under the eyes, so the pupils keep their catchlight.
 * Only for the lit (desktop) cast: a phone draws the riders unlit. */
export function bigoteSinBrillo(grupo: Object3D, nombre: string) {
  grupo.traverse((o) => {
    const malla = o as SkinnedMesh
    if (!malla.isSkinnedMesh || malla.name !== nombre) return
    const cabeza = malla.skeleton.bones.findIndex((b) => /Head(_\d+)?$/.test(b.name))
    if (cabeza < 0) return
    const m = malla.material as MeshStandardMaterial
    const antes = m.onBeforeCompile, clave = m.customProgramCacheKey()
    const aCabeza = new Matrix4().multiplyMatrices(malla.skeleton.boneInverses[cabeza], malla.bindMatrix)
    m.onBeforeCompile = (s, r) => {
      antes.call(m, s, r)
      s.uniforms.uACabeza = { value: aCabeza }
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uACabeza;\nvarying float vAlto;')
        .replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvAlto = (uACabeza * vec4(position, 1.0)).y;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlto;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.directSpecular *= 1.0 - smoothstep(0.055, 0.07, vAlto) * (1.0 - smoothstep(0.125, 0.14, vAlto))
    * (1.0 - smoothstep(0.1, 0.22, dot(sampledDiffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))));`)
    }
    m.customProgramCacheKey = () => 'bigote' + clave
  })
}
