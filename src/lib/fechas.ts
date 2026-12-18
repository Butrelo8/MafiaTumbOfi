// Tour dates: the file /data/fechas.json is written by a separate watcher (docs/design/escenas-plan.md §5). This reads it and
// never invents a row: anything missing, malformed or past counts as the empty state.
export interface Fecha {
  fecha: string // YYYY-MM-DD, Mexico City calendar day
  hora: string | null
  ciudad: string
  estado: string | null
  lugar: string | null
  post: string
  boletos: string | null
}

const texto = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const enlace = (v: unknown) => { const t = texto(v); return t && /^https:\/\//.test(t) ? t : null }

/** Today's calendar day in Mexico City, as YYYY-MM-DD. `new Date('2026-12-05')` is UTC midnight and shows the 4th there, so compare strings. */
export function hoyMexico(ahora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ahora)
}

/** The rows that may be shown: valid, today or later, ascending. Not a file this version understands: no rows. */
export function leerFechas(datos: unknown, hoy: string): Fecha[] {
  const d = datos as { version?: unknown; fechas?: unknown } | null
  if (!d || d.version !== 1 || !Array.isArray(d.fechas)) return []
  const filas: Fecha[] = []
  for (const f of d.fechas as Record<string, unknown>[]) {
    const fecha = texto(f?.fecha), ciudad = texto(f?.ciudad), post = enlace(f?.post)
    if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha < hoy || !ciudad || !post) continue
    filas.push({ fecha, hora: texto(f.hora), ciudad, estado: texto(f.estado), lugar: texto(f.lugar), post, boletos: enlace(f.boletos) })
  }
  return filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora ?? '').localeCompare(b.hora ?? ''))
}

/** "sáb, 5 dic" from the day's own parts, so the time zone of the visitor cannot move it. */
export function etiquetaFecha(fecha: string): string {
  const [y, m, d] = fecha.split('-').map(Number)
  return new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(Date.UTC(y, m - 1, d)))
}

export async function cargarFechas(url = '/data/fechas.json', pedir: typeof fetch = fetch, ahora = new Date()): Promise<Fecha[]> {
  try {
    const r = await pedir(url)
    return r.ok ? leerFechas(await r.json(), hoyMexico(ahora)) : []
  } catch {
    return []
  }
}
