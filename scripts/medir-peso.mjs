#!/usr/bin/env node
// Mide los bytes transferidos en móvil hasta html[data-listo] y los que llegan después.
//   node scripts/medir-peso.mjs <url> [gestos=5]
// Usa el playwright global (npm i -g playwright). Mide la ruta de Chromium (AV1); la de Safari (HEVC) no se
// puede emular en Linux: se cuenta sumando archivos.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function separarSolicitudes(solicitudes, corte) {
  const filas = solicitudes.map((s) => {
    let entrada = 0, despues = 0
    for (const parte of s.partes) {
      if (parte.timestamp <= corte) entrada += parte.bytes
      else despues += parte.bytes
    }
    return { ...s, entrada, despues, total: entrada + despues }
  }).sort((a, b) => b.total - a.total || a.id - b.id)
  return {
    entrada: filas.reduce((n, s) => n + s.entrada, 0),
    despues: filas.reduce((n, s) => n + s.despues, 0),
    filas,
  }
}

async function medir() {
  const require = createRequire(import.meta.url)
  const { chromium } = require(`${execSync('npm root -g').toString().trim()}/playwright`)
  const [url, gestos = '5'] = process.argv.slice(2)
  if (!url) { console.error('uso: node scripts/medir-peso.mjs <url> [gestos]'); process.exitCode = 2; return }

  const LIMITE_ENTRADA = 3_000_000, LIMITE_GESTO = 1024 * 1024
  const navegador = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 })
    const pagina = await contexto.newPage()
    const cdp = await contexto.newCDPSession(pagina)
    const solicitudes = [], activas = new Map()
    let secuencia = 0, diferenciaReloj = null, marcaEpoch = null, ultimaActividad = Date.now()
    const actividad = () => { ultimaActividad = Date.now() }
    const bytesRegistrados = (s) => s.partes.reduce((n, p) => n + p.bytes, 0)
    const completar = (s, total, timestamp) => {
      const faltan = total - bytesRegistrados(s)
      if (faltan > 0) s.partes.push({ timestamp, bytes: faltan })
    }

    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    // 4G de teléfono (9 Mbps, 40 ms).
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 9e6 / 8, uploadThroughput: 2e6 / 8 })
    cdp.on('Network.requestWillBeSent', (e) => {
      actividad()
      if (diferenciaReloj === null && e.wallTime !== undefined) diferenciaReloj = e.wallTime - e.timestamp
      const anterior = activas.get(e.requestId)
      if (e.redirectResponse && anterior) {
        anterior.status = e.redirectResponse.status
        completar(anterior, Number(e.redirectResponse.encodedDataLength ?? bytesRegistrados(anterior)), e.timestamp)
        activas.delete(e.requestId)
      }
      const solicitud = { id: ++secuencia, requestId: e.requestId, url: e.request.url, method: e.request.method, inicio: e.timestamp, status: null, partes: [] }
      solicitudes.push(solicitud)
      activas.set(e.requestId, solicitud)
    })
    cdp.on('Network.responseReceived', (e) => {
      actividad()
      const s = activas.get(e.requestId)
      if (s) s.status = e.response.status
    })
    cdp.on('Network.dataReceived', (e) => {
      actividad()
      const s = activas.get(e.requestId)
      if (s) s.partes.push({ timestamp: e.timestamp, bytes: e.encodedDataLength })
    })
    cdp.on('Network.loadingFinished', (e) => {
      actividad()
      const s = activas.get(e.requestId)
      if (s) {
        completar(s, e.encodedDataLength, e.timestamp)
        activas.delete(e.requestId)
      }
    })
    cdp.on('Network.loadingFailed', (e) => {
      actividad()
      activas.delete(e.requestId)
    })

    await pagina.exposeFunction('__mtoMarcaPrimerFrame', (epochMs) => { if (marcaEpoch === null) marcaEpoch = epochMs / 1000 })
    await pagina.addInitScript(() => {
      const avisar = () => {
        const html = document.documentElement
        if (html?.dataset.listo === '1' && !window.__mtoFrameAvisado) {
          window.__mtoFrameAvisado = true
          void window.__mtoMarcaPrimerFrame(performance.timeOrigin + performance.now())
        }
      }
      const observar = () => {
        if (!document.documentElement) { document.addEventListener('DOMContentLoaded', observar, { once: true }); return }
        new MutationObserver(avisar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-listo'] })
        avisar()
      }
      observar()
    })

    await pagina.goto(url, { waitUntil: 'commit' })
    const t0 = Date.now()
    while (marcaEpoch === null && Date.now() - t0 < 180000) await pagina.waitForTimeout(50)
    if (marcaEpoch === null) throw new Error('No apareció html[data-listo="1"] en 180000 ms')
    if (diferenciaReloj === null) throw new Error('Chromium no entregó el reloj de la primera solicitud')
    const corte = marcaEpoch - diferenciaReloj

    const calma = async (max = 180000) => {
      const inicio = Date.now()
      while (Date.now() - inicio < max) {
        if (activas.size === 0 && Date.now() - ultimaActividad >= 3000) return
        await pagina.waitForTimeout(50)
      }
    }
    await calma()
    const gestosMedidos = []
    for (let i = 1; i <= +gestos; i++) {
      const inicio = solicitudes.length
      await pagina.keyboard.press('PageDown')
      await calma(30000)
      gestosMedidos.push({ numero: i, bytes: separarSolicitudes(solicitudes.slice(inicio), Infinity).entrada })
    }

    const resultado = separarSolicitudes(solicitudes, corte)
    const entradaPasa = resultado.entrada <= LIMITE_ENTRADA
    console.log(`entry_bytes=${resultado.entrada} after_bytes=${resultado.despues} limit=${LIMITE_ENTRADA} ${entradaPasa ? 'pass' : 'fail'}`)
    console.log('bytes_total  entry_bytes  after_bytes  start_ms_from_first_frame  request')
    for (const s of resultado.filas) {
      const inicio = Math.round((s.inicio - corte) * 1000)
      console.log(`${String(s.total).padStart(11)} ${String(s.entrada).padStart(12)} ${String(s.despues).padStart(12)} ${String(inicio).padStart(26)}  ${s.method} ${s.url}`)
    }
    let falla = !entradaPasa
    for (const { numero, bytes } of gestosMedidos) {
      const pasa = bytes <= LIMITE_GESTO
      if (!pasa) falla = true
      console.log(`gesto ${numero}: bytes=${bytes} limit=${LIMITE_GESTO} ${pasa ? 'pass' : 'fail'}`)
    }
    process.exitCode = falla ? 1 : 0
  } finally {
    await navegador.close()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await medir()
