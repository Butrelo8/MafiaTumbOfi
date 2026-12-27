// The game's own night: a humid charcoal sky with a low bank of cloud and a warm glow from beyond the hills, two ridges, and
// the haze the distant ground fades into. (The live scene keeps lib/vivoCielo.)
import { BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Fog, Mesh, MeshBasicMaterial, ShaderMaterial, SphereGeometry, type Scene } from 'three'

const HORIZONTE = 0x494044, NIEBLA = { cerca: 45, lejos: 295 }
const vec3 = (hex: number) => `vec3(${[16, 8, 0].map((b) => (((hex >> b) & 255) / 255).toFixed(4)).join(', ')})`
/** Seen from the camera: its height and depth, which the ridges are measured from. */
const OJO = { x: 1.72, y: 9.6, z: 15.5 }

/** A ridge `lejos` metres away whose crest stands `grados(azimuth)` degrees over the horizon; 0 degrees is straight ahead. Its
 * foot, down at the ground's level, is lost in the haze, so that the road runs into mist and not into a wall. */
function loma(lejos: number, hex: number, grados: (az: number) => number, pos: number[], col: number[]) {
  const c = new Color(hex), bruma = new Color(HORIZONTE).lerp(c, 0.2), N = 200
  const altura = (g: number) => OJO.y + lejos * Math.tan((g * Math.PI) / 180)
  /** Column `i`, row `f`: below the ground, the ground, half a degree over the horizon at most, the crest. */
  const punto = (i: number, f: number) => {
    const az = -90 + (180 * i) / N, rad = (az * Math.PI) / 180, cresta = grados(az)
    const y = [-40, 0, altura(Math.min(cresta, 0.7)), altura(cresta)][f]
    return [OJO.x + lejos * Math.sin(rad), y, OJO.z - lejos * Math.cos(rad)]
  }
  for (let i = 0; i < N; i++) {
    for (let f = 0; f < 3; f++) {
      for (const [j, k] of [[i, f], [i + 1, f], [i + 1, f + 1], [i, f], [i + 1, f + 1], [i, f + 1]]) {
        pos.push(...punto(j, k))
        const tono = k < 2 ? bruma : c
        col.push(tono.r, tono.g, tono.b)
      }
    }
  }
}
const cerro = (az: number, en: number, ancho: number) => Math.exp(-(((az - en) / ancho) ** 2))

export function crearCielo(scene: Scene) {
  scene.background = new Color(HORIZONTE)
  scene.fog = new Fog(HORIZONTE, NIEBLA.cerca, NIEBLA.lejos)
  const cupula = new Mesh(new SphereGeometry(10, 32, 16), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: /* glsl */ `varying vec3 vDir;
void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }`,
    fragmentShader: /* glsl */ `varying vec3 vDir;
float azar(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(azar(i), azar(i + vec2(1.0, 0.0)), f.x), mix(azar(i + vec2(0.0, 1.0)), azar(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y, az = atan(d.x, -d.z);
  vec3 c = mix(${vec3(HORIZONTE)}, ${vec3(0x2a2c3a)}, smoothstep(0.0, 0.11, h));
  c = mix(c, ${vec3(0x111928)}, smoothstep(0.09, 0.3, h));
  // the low cloud: wide and flat, broken along the horizon
  vec2 p = vec2(az * 7.0, h * 38.0);
  float n = ruido(p * vec2(0.8, 0.7)) * 0.6 + ruido(p * 2.3) * 0.28 + ruido(p * 5.1) * 0.12;
  float banda = smoothstep(0.035, 0.07, h) * (1.0 - smoothstep(0.11, 0.19, h));
  float nube = banda * smoothstep(0.42, 0.68, n);
  c = mix(c, mix(${vec3(0x4a3d40)}, ${vec3(0x2b2a36)}, smoothstep(0.05, 0.15, h)), nube);
  // a town somewhere behind the hills
  vec2 q = vec2((az - 0.16) / 0.2, (h - 0.06) / 0.07);
  c += ${vec3(0x4a2a10)} * exp(-dot(q, q)) * (0.7 + 0.5 * nube);
  float t = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  gl_FragColor = vec4(c + (t - 0.5) / 160.0, 1.0);
}`,
  }))
  cupula.frustumCulled = false
  cupula.renderOrder = 1000

  const pos: number[] = [], col: number[] = []
  // the highest crest off to the left, a low saddle where the road goes
  loma(300, 0x303239, (az) => 3.1 + 3.4 * cerro(az, -15, 11) + 1.6 * cerro(az, 24, 13) - 2.3 * cerro(az, 3, 7) + 0.35 * Math.sin(az * 0.37) + 0.18 * Math.sin(az * 1.3), pos, col)
  loma(282, 0x192526, (az) => 0.9 + 2.3 * cerro(az, 17, 8) + 1.5 * cerro(az, -27, 10) - 0.9 * cerro(az, 0, 5)
    + 0.22 * Math.sin(az * 0.8) + 0.14 * Math.abs(Math.sin(az * 2.9)) + 0.1 * Math.abs(Math.sin(az * 6.7)), pos, col)
  const geo = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  const lomas = new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, side: DoubleSide }))
  lomas.frustumCulled = false
  return [cupula, lomas]
}
