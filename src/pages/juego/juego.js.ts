// The game's script, bundled on its own: inside Astro's module graph it would share chunks with /escena and change what that
// page downloads.
import { build, type Plugin } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const ESCENA = resolve('src/scripts/vivoSecciones.ts')
const PIEZAS = ['fusionar', 'vidrios', 'ocluirCabina', 'reflejarLunas', 'cargarNoche', 'entornoProvisional', 'ranurasDefensa', 'CAJA_CABINA']

/** `vivo-piezas` is vivoSecciones.ts with its private helpers exported. A renamed helper fails the build. */
const piezas: Plugin = {
  name: 'vivo-piezas',
  setup(b) {
    // the live scene's own lazy chunks: only its start-up asks for them, and that is left out of this bundle
    b.onResolve({ filter: /\/(vivoCaras|vivoBloom)$/, namespace: 'piezas' }, (a) => ({ path: a.path, external: true }))
    b.onResolve({ filter: /^vivo-piezas$/ }, () => ({ path: ESCENA, namespace: 'piezas' }))
    b.onLoad({ filter: /.*/, namespace: 'piezas' }, async () => ({
      contents: `${await readFile(ESCENA, 'utf8')}\nexport { ${PIEZAS.join(', ')} }\n`, loader: 'ts', resolveDir: resolve('src/scripts'),
    }))
  },
}

/** The script with one roadside; scripts/juego/variantes.mjs bundles the other directions for their stills. */
export async function empacar(orilla = 'base') {
  const { outputFiles } = await build({
    entryPoints: ['src/scripts/juego/main.ts'], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, plugins: [piezas],
    define: { ORILLA: JSON.stringify(orilla) },
  })
  return outputFiles[0].text
}

export async function GET() {
  return new Response(await empacar(), { headers: { 'content-type': 'text/javascript' } })
}
