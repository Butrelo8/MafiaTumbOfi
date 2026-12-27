// The traffic's wheels turn in the shader, so they cost no draw call: every wheel vertex carries its axle, and the road's scroll with the
// instance's own place give how far that car has driven over the ground (the same for both ways of the road). The models' wheels are one
// flat colour, so a dark tyre and an uneven rim are painted on: that is what makes the turn visible.
import { BufferAttribute, type BufferGeometry, type Material } from 'three'

/** Road metres scrolled; the scene writes it each frame. */
export const caminoRuedas = { value: 0 }
export const esRueda = (nombre: string) => /Wheels/.test(nombre)

/** `eje` on every vertex: the axle's y and z and the tyre's radius, zeros off the wheels. One wheel node is one axle. */
export function marcarEje(geo: BufferGeometry, rueda: boolean) {
  const n = geo.attributes.position.count, eje = new Float32Array(n * 3)
  if (rueda) {
    geo.computeBoundingBox()
    const { min, max } = geo.boundingBox!
    for (let i = 0; i < n; i++) eje.set([(min.y + max.y) / 2, (min.z + max.z) / 2, (max.y - min.y) / 2], i * 3)
  }
  geo.setAttribute('eje', new BufferAttribute(eje, 3))
}

/** Moves the axles with their geometry (`translate` leaves a custom attribute where it was). */
export function correrEje(geo: BufferGeometry, y: number, z: number) {
  const eje = geo.attributes.eje
  for (let i = 0; i < eje.count; i++) if (eje.getZ(i) > 0) eje.setXY(i, eje.getX(i) + y, eje.getY(i) + z)
}

export function rodar(material: Material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.camino = caminoRuedas
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 eje;
uniform float camino;
varying vec3 vRueda;
mat2 gira;`)
      // the angle is about +x: the top of a tyre goes toward the car's own front, -z
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float ang = eje.z > 0.0 ? -instanceMatrix[2].z * (camino - instanceMatrix[3].z) / eje.z : 0.0;
gira = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
objectNormal.yz = gira * objectNormal.yz;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vRueda = eje.z > 0.0 ? vec3((position.yz - eje.xy) / eje.z, 1.0) : vec3(0.0);
if (eje.z > 0.0) transformed.yz = eje.xy + gira * (transformed.yz - eje.xy);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRueda;
float arco(float t, float desde, float largo) { return step(mod(t - desde, 6.2832), largo); }`)
      // after the paint's tint, so a red car has no red tyres
      .replace('#include <color_fragment>', `#include <color_fragment>
if (vRueda.z > 0.5) {
  float r = length(vRueda.xy), t = atan(vRueda.y, vRueda.x);
  // three arcs of different lengths, none repeating within a turn, so the wheel cannot seem to run backwards
  float hueco = max(max(arco(t, 0.0, 1.9), arco(t, 2.7, 1.0)), arco(t, 4.6, 0.55)) * step(0.2, r) * step(r, 0.56);
  float llanta = 1.0 - smoothstep(0.66, 0.72, r);
  vec3 rin = mix(vec3(0.42), vec3(0.025), hueco);
  diffuseColor.rgb = mix(vec3(0.012), rin, llanta);
}`)
  }
}
