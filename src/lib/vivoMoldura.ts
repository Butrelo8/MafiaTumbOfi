import type { Mesh, MeshStandardMaterial, Object3D } from 'three'

/** An aluminium strip lies flush on the face of the side moulding and pokes through it as a row of dots: its vertices go 1 mm
 * into the body. Only the strip's own box (mirrored in x), so the other aluminium (badges, lettering) stays where it is. A
 * depth offset on the material cannot do this: the one strong enough to hide the dots also thins the badges. */
export function meterTira(parte: Object3D) {
  parte.traverse((o) => {
    const malla = o as Mesh
    if (!malla.isMesh || (malla.material as MeshStandardMaterial).name !== 'web_aluminio') return
    const p = malla.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      if (Math.abs(x) > 0.82 && Math.abs(x) < 0.885 && y > 0.965 && y < 0.997 && z > -2.51 && z < -2.23) {
        p.setX(i, x - Math.sign(x) * 0.001)
        p.needsUpdate = true
      }
    }
  })
}
