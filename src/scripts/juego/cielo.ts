// The game's own night: a humid charcoal sky with a low bank of cloud and a warm glow from beyond the hills, two ridges, and
// the haze the distant ground fades into. (The live scene keeps lib/vivoCielo.)
import { BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Fog, Mesh, MeshBasicMaterial, ShaderMaterial, SphereGeometry, type Scene } from 'three'

const HORIZONTE = 0x494044, NIEBLA = { cerca: 45, lejos: 295 }
const vec3 = (hex: number) => `vec3(${[16, 8, 0].map((b) => (((hex >> b) & 255) / 255).toFixed(4)).join(', ')})`
/** Seen from the camera: its height and depth, which the ridges are measured from. */
const OJO = { x: 1.72, y: 9.6, z: 15.5 }

/** A ridge `lejos` metres away whose crest stands `grados(azimuth)` degrees over the horizon; 0 degrees is straight ahead. It is
 * cut into flanks running down from the crest, the ones turned to the moon lighter, with a thin moonlit rim; its foot, down at
 * the ground's level, is lost in the haze, so that the road runs into mist and not into a wall. */
function loma(lejos: number, [sombra, luna, filo]: number[], brumoso: number, grados: (az: number) => number, pos: number[], col: number[]) {
  const oscuro = new Color(sombra), claro = new Color(luna), borde = new Color(filo), bruma = new Color(HORIZONTE), c = new Color(), N = 240
  const altura = (g: number) => OJO.y + lejos * Math.tan((g * Math.PI) / 180)
  /** How high each row stands, as a share of the crest; how much haze it has. */
  const FILAS = [0, 0.14, 0.34, 0.56, 0.78, 0.965, 1], BRUMA = [0.85, 0.66, 0.38, 0.16, 0.04, 0, 0]
  const azar = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7 + lejos) * 43758.5453; return v - Math.floor(v) }
  /** Column `i`, row `f` (-1 is below the ground). Inner rows stray sideways, so the flanks do not run straight down. */
  const punto = (i: number, f: number) => {
    const az = -90 + (180 * i) / N, rad = (az * Math.PI) / 180
    const ladeo = f > 0 && f < 5 ? (azar(i, f) - 0.5) * 0.02 + Math.sin(i * 0.21 + f) * 0.008 : 0
    const y = f < 0 ? -40 : altura(grados(az)) * FILAS[f]
    return [OJO.x + lejos * Math.sin(rad + ladeo), y, OJO.z - lejos * Math.cos(rad + ladeo)]
  }
  for (let i = 0; i < N; i++) {
    for (let f = -1; f < FILAS.length - 1; f++) {
      for (const [n, esquinas] of [[[i, f], [i + 1, f], [i + 1, f + 1]], [[i, f], [i + 1, f + 1], [i, f + 1]]].entries()) {
        const fila = Math.max(0, f), az = -90 + (180 * i) / N
        // spurs: two beats running slantwise down the face, and the slope of the crest itself
        const cara = Math.sin(az * 0.55 + fila * 0.85 + 1.7 * Math.sin(az * 0.13)) + 0.6 * Math.sin(az * 1.45 - fila * 0.6)
          + 2.2 * (grados(az + 1) - grados(az - 1)) + (azar(Math.floor(i / 3), fila * 2 + n) - 0.5) * 0.7
        const luz = Math.min(1, Math.max(0, cara * 0.7 + 0.45))
        for (const [j, k] of esquinas) {
          pos.push(...punto(j, k))
          if (k === FILAS.length - 1) c.copy(borde).lerp(claro, 1 - luz)
          else c.copy(oscuro).lerp(claro, luz).lerp(bruma, k < 0 ? 0.85 : BRUMA[k] * brumoso)
          col.push(c.r, c.g, c.b)
        }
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
  // the far range blue with distance, the near hills the green-black of scrub
  loma(300, [0x1b2031, 0x282f49, 0x465072], 1, (az) => 3.1 + 3.4 * cerro(az, -15, 11) + 1.6 * cerro(az, 24, 13) - 2.3 * cerro(az, 3, 7) + 0.35 * Math.sin(az * 0.37) + 0.18 * Math.sin(az * 1.3)
    + 0.22 * Math.abs(Math.sin(az * 0.71 + 1)) + 0.09 * Math.sin(az * 3.7), pos, col)
  loma(282, [0x0f1a1a, 0x22342b, 0x3c5246], 0.7, (az) => 0.9 + 2.3 * cerro(az, 17, 8) + 1.5 * cerro(az, -27, 10) - 0.9 * cerro(az, 0, 5)
    + 0.22 * Math.sin(az * 0.8) + 0.14 * Math.abs(Math.sin(az * 2.9)) + 0.1 * Math.abs(Math.sin(az * 6.7)), pos, col)
  const geo = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)).setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  const lomas = new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, side: DoubleSide }))
  lomas.frustumCulled = false
  return [cupula, lomas]
}
