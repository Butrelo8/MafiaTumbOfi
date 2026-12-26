// Shared by the /escena browser tests. Chromium comes from the global Playwright; where there is none (the deploy workflow) the
// tests are skipped. The page is read from dist/, rebuilt first if anything in src/ is newer, and the 3D scene is blocked: what
// these tests check is HTML and CSS, so they need no GPU.
import { execFile, execSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const raiz = fileURLToPath(new URL('../../', import.meta.url))
const dist = join(raiz, 'dist')

export function cargarChromium() {
  try {
    return createRequire(import.meta.url)(`${execSync('npm root -g').toString().trim()}/playwright`).chromium
  } catch {
    console.warn('tests/lib/escena.mjs: no global Playwright, /escena browser tests skipped')
    return null
  }
}

let construido
export function construir() {
  const pagina = join(dist, 'escena/index.html')
  const vieja = () => {
    if (!existsSync(pagina)) return true
    const hecha = statSync(pagina).mtimeMs
    return readdirSync(join(raiz, 'src'), { recursive: true }).some((f) => statSync(join(raiz, 'src', f)).mtimeMs > hecha)
  }
  construido ??= vieja() ? promisify(execFile)('bun', ['run', 'build'], { cwd: raiz, maxBuffer: 1 << 26 }) : Promise.resolve()
  return construido
}

export async function abrir(navegador, { ancho, alto, reducedMotion = 'no-preference', antes }) {
  const page = await navegador.newPage({ viewport: { width: ancho, height: alto }, reducedMotion })
  if (antes) await page.addInitScript(antes)
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.host !== 'escena.test' || /vivoSecciones|^\/vivo\//.test(url.pathname)) return route.abort()
    let archivo = join(dist, decodeURIComponent(url.pathname))
    if (url.pathname.endsWith('/')) archivo = join(archivo, 'index.html')
    return existsSync(archivo) ? route.fulfill({ path: archivo }) : route.fulfill({ status: 404 })
  })
  await page.goto('http://escena.test/escena/')
  return page
}
