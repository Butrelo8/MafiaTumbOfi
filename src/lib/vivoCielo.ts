// The night over /escena: a charcoal blue overhead that falls to a muted warm haze at the horizon, and the fog that goes with
// it. Every stop sees the same sky, since it is coloured by the view ray's elevation.
import { BackSide, Color, Fog, LinearSRGBColorSpace, Mesh, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3, type Material, type Scene } from 'three'

export type RGB = [number, number, number]

/** sRGB 0-255, as they are meant to look on screen: the haze at the horizon (also the fog's colour), a slate a few degrees up
 * and the night overhead. */
export const CIELO: Record<'horizonte' | 'medio' | 'alto', RGB> = { horizonte: [86, 70, 61], medio: [49, 50, 66], alto: [15, 21, 38] }
/** Metres of view depth. Nothing is fogged this near; everything is gone this far, short of the far plane (320). */
export const NIEBLA = { cerca: 12, lejos: 230 }
/** The haze the treelines carry even up close, so they read as a layer of hills between the dark roadside and the sky. */
const CALINA = 0.14

// three r181's AgX (tonemapping_pars_fragment), column-major, to find what the bloom path has to draw
const por = (m: number[], v: RGB): RGB => [0, 1, 2].map((i) => m[i] * v[0] + m[3 + i] * v[1] + m[6 + i] * v[2]) as RGB
const A_REC2020 = [0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.088, 0.0433, 0.0113, 0.8956]
const DE_REC2020 = [1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187]
const ENTRADA = [0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859]
const SALIDA = [1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405]
const contraste = (x: number) => {
  const x2 = x * x, x4 = x2 * x2
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232
}
export function agx(c: RGB): RGB {
  const v = por(ENTRADA, por(A_REC2020, c)).map((x) => contraste(Math.min(1, Math.max(0, (Math.log2(Math.max(x, 1e-10)) + 12.47393) / (4.026069 + 12.47393))))) as RGB
  const s = por(SALIDA, v).map((x) => Math.pow(Math.max(0, x), 2.2)) as RGB
  return por(DE_REC2020, s).map((x) => Math.min(1, Math.max(0, x))) as RGB
}
export const aLineal = (s: number) => (s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4))
export const aSrgb = (l: number) => (l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055)

/** The linear colour that AgX (the bloom path's output pass) turns into `srgb` (0-255). */
export function agxInverso(srgb: RGB): RGB {
  const meta = srgb.map((c) => aLineal(c / 255)) as RGB
  let x = meta.slice() as RGB
  for (let i = 0; i < 200; i++) {
    const y = agx(x)
    x = x.map((v, k) => v * Math.pow((meta[k] + 1e-5) / (y[k] + 1e-5), 0.5)) as RGB
  }
  return x
}

const FUNCION = /* glsl */ `
uniform vec3 uHorizonte, uMedio, uAlto;
vec3 cielo(float h) {
  vec3 c = mix(uHorizonte, uMedio, smoothstep(0.0, 0.1, h));
  return mix(c, uAlto, smoothstep(0.11, 0.45, h));
}`

export function crearCielo(scene: Scene) {
  const u = { uHorizonte: { value: new Vector3() }, uMedio: { value: new Vector3() }, uAlto: { value: new Vector3() } }
  const fondo = new Color(), niebla = new Fog(0, NIEBLA.cerca, NIEBLA.lejos)
  scene.background = fondo
  scene.fog = niebla

  // drawn after the other opaque meshes, at the far depth: only the sky that shows is shaded
  const cupula = new Mesh(new SphereGeometry(10, 32, 16), new ShaderMaterial({
    uniforms: u, side: BackSide, depthWrite: false,
    vertexShader: /* glsl */ `varying vec3 vDir;
void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }`,
    // the noise breaks the 8-bit steps of a tall dark gradient
    fragmentShader: /* glsl */ `varying vec3 vDir;${FUNCION}
void main() {
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  gl_FragColor = vec4(cielo(normalize(vDir).y) * (1.0 + (n - 0.5) * 0.05), 1.0);
}`,
  }))
  cupula.name = 'cielo'
  cupula.frustumCulled = false
  cupula.renderOrder = 1000

  const colores = [CIELO.horizonte, CIELO.medio, CIELO.alto]
  const tablas = [colores.map((c) => c.map((x) => x / 255) as RGB), colores.map(agxInverso)]
  let lineal: boolean | undefined
  /** `true` while the frame goes through the bloom's linear target and its AgX output pass: the same colours on screen. */
  function poner(conBloom: boolean) {
    if (conBloom === lineal) return
    lineal = conBloom
    const [h, m, a] = tablas[+conBloom]
    u.uHorizonte.value.fromArray(h); u.uMedio.value.fromArray(m); u.uAlto.value.fromArray(a)
    niebla.color.setRGB(...h, conBloom ? LinearSRGBColorSpace : SRGBColorSpace)
    fondo.copy(niebla.color)
  }
  poner(false)

  /** For what stands tall in the distance (treelines, signs): fogs into the sky behind it, not into the horizon's colour, so a
   * far hill never ends up lighter than the sky above the horizon. `calina` is the share of that haze it has even up close. */
  function fundir(material: Material, calina = CALINA) {
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCielo;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvCielo = mvPosition.xyz * mat3(viewMatrix);')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCielo;${FUNCION}`)
        .replace('#include <fog_fragment>', `gl_FragColor.rgb = mix(gl_FragColor.rgb, cielo(normalize(vCielo).y), mix(${calina.toFixed(2)}, 1.0, smoothstep(fogNear, fogFar, vFogDepth)));`)
    }
    material.customProgramCacheKey = () => `fundir-cielo-${calina}`
    return material
  }

  return { cupula, poner, fundir }
}

// The rear window, as the screen should show the sky in it: the warm haze low on the pane, the slate above.
const REFLEJO: [RGB, RGB] = [[46, 38, 36], [27, 30, 45]]

/** Quiets the glass panes that face backward: the night map's amber lamps mostly greyed and dimmed, and one broad reflection
 * of the sky across the pane. In the truck's frame, which is the world's. Both paths tone map it, so one radiance serves. */
/** The rear pane's opacity seen from behind: low enough for the riders' heads and shoulders to read through it. */
const LUNETA = 0.4

export function reflejarEnVidrio(material: Material) {
  const [abajo, arriba] = REFLEJO.map((c) => `vec3(${agxInverso(c).map((v) => v.toFixed(5)).join(', ')})`)
  const antes = material.onBeforeCompile, clave = material.customProgramCacheKey()
  material.onBeforeCompile = (s, r) => {
    antes.call(material, s, r)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAtrasP, vAtrasN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
vAtrasP = (modelMatrix * vec4(transformed, 1.0)).xyz;
vAtrasN = inverseTransformDirection(transformedNormal, viewMatrix);`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAtrasP, vAtrasN;')
      .replace('#include <opaque_fragment>', `// all panes are one mesh with no depth sort, so from behind the windshield and the far side windows, seen through the cab,
// would cover the rear one: leave them out
vec3 n = normalize(vAtrasN);
bool parabrisas = abs(n.z) > 0.4 && vAtrasP.z < 0.0, lejano = abs(n.x) > 0.5 && (vAtrasP.x - 1.72) * (cameraPosition.x - 1.72) < 0.0;
if (cameraPosition.z > 1.8 && (parabrisas || lejano)) discard;
float atras = smoothstep(0.5, 0.8, abs(normalize(vAtrasN).z)) * step(1.0, vAtrasP.z)
  * step(vAtrasP.z, cameraPosition.z); // both faces of the pane, only when looked at from behind
vec3 quieto = mix(vec3(dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722))), outgoingLight, 0.4) * 0.3;
float banda = smoothstep(0.45, 0.0, abs(vAtrasP.x * 0.5 + vAtrasP.y - 2.45));
quieto += mix(${abajo}, ${arriba}, smoothstep(1.2, 1.75, vAtrasP.y)) * (1.0 + 0.5 * banda);
outgoingLight = mix(outgoingLight, quieto, atras);
// the rear pane lets the riders show (owner 2026-12-27). It shares its material with other panes: only the upper back of the truck
diffuseColor.a = mix(diffuseColor.a, ${LUNETA.toFixed(2)}, atras * step(1.5, vAtrasP.z) * step(0.9, vAtrasP.y));
#include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => 'atras' + clave
}
