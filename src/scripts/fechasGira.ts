import { cargarFechas, etiquetaFecha } from '../lib/fechas'

/** Replaces the server-rendered empty state with the dates, only when the watcher's file has future rows. The DOM list shows all of them. */
export async function fechasGira() {
  const lista = document.getElementById('fechas-lista')
  const vacio = document.getElementById('fechas-vacio')
  if (!lista || !vacio) return
  const filas = await cargarFechas()
  if (!filas.length) return
  for (const f of filas) {
    const li = document.createElement('li')
    const dia = document.createElement('time')
    dia.dateTime = f.fecha; dia.textContent = etiquetaFecha(f.fecha)
    const donde = document.createElement('span')
    donde.textContent = [f.ciudad, f.estado].filter(Boolean).join(', ') + (f.lugar ? ` · ${f.lugar}` : '') + (f.hora ? ` · ${f.hora} h` : '')
    li.append(dia, donde)
    const enlaces = [['Publicación', f.post], ...(f.boletos ? [['Boletos', f.boletos]] : [])]
    for (const [etiqueta, href] of enlaces) {
      const a = document.createElement('a')
      a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = etiqueta
      a.setAttribute('aria-label', `${etiqueta}: ${f.ciudad}, ${etiquetaFecha(f.fecha)}`)
      li.append(a)
    }
    lista.append(li)
  }
  lista.hidden = false
  vacio.hidden = true
}
