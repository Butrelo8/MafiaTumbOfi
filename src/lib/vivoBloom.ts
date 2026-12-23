// Desktop-only bloom (ticket 41). Loaded with import() so a phone never downloads it. The scene renders to a 4x MSAA half-float
// target, the bloom pass works at half resolution on what exceeds UMBRAL (emissive lamps, screen, LEDs), and OutputPass applies
// the renderer's AgX and sRGB output.
import { HalfFloatType, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

export const FUERZA = 0.35, RADIO = 0.3, UMBRAL = 2.0

export function crearBloom(renderer: WebGLRenderer, scene: Scene, cam: Camera, w: number, h: number, dpr: number) {
  const destino = new WebGLRenderTarget(w * dpr, h * dpr, { type: HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, destino)
  composer.setPixelRatio(dpr)
  composer.setSize(w, h)
  const escena = new RenderPass(scene, cam)
  const medida = { calls: 0, tris: 0 }
  const dibujar = escena.render.bind(escena) as typeof escena.render
  // renderer.info resets on every render() call: read it right after the scene's own draw, before the post passes
  escena.render = (...a) => { dibujar(...a); medida.calls = renderer.info.render.calls; medida.tris = renderer.info.render.triangles }
  composer.addPass(escena)
  composer.addPass(new UnrealBloomPass(new Vector2(w, h), FUERZA, RADIO, UMBRAL))
  composer.addPass(new OutputPass())
  return {
    medida,
    /** Where the scene is drawn: three builds a material apart for a render target (linear, no tone mapping), so whatever this
     * draws has to be compiled with it set. */
    destino,
    render: () => composer.render(),
    ajustar(w: number, h: number, dpr: number) { composer.setPixelRatio(dpr); composer.setSize(w, h) },
    dispose() { composer.dispose(); composer.renderTarget1.dispose(); composer.renderTarget2.dispose() },
  }
}
