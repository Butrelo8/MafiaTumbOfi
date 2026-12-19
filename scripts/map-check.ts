import { readdirSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'

type FrontMatter = Record<string, string>

interface Ticket {
  file: string
  relative: string
  number: string | null
  status: string
  closedAs: string
  gist: string
  blockedBy: string[]
}

export interface CheckResult {
  lines: string[]
  errors: number
}

function unquote(value: string): string {
  const v = value.trim()
  if (v.length >= 2 && ((v[0] === '"' && v.at(-1) === '"') || (v[0] === "'" && v.at(-1) === "'"))) {
    return v.slice(1, -1)
  }
  return v
}

export function parseFrontMatter(text: string): FrontMatter {
  const body = text.replace(/^\uFEFF/, '')
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(body)
  if (!match) return {}
  const fm: FrontMatter = {}
  let key = ''
  for (const line of match[1].split(/\r?\n/)) {
    const field = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line)
    if (field) {
      key = field[1]
      fm[key] = field[2].trim()
      continue
    }
    const item = /^\s+-\s+(.*)$/.exec(line)
    if (item && key) fm[key] = fm[key] ? `${fm[key]}, ${item[1].trim()}` : item[1].trim()
  }
  return fm
}

function parseBlockedBy(raw: string | undefined): string[] {
  if (!raw) return []
  let v = raw.trim()
  if (!v || v === '[]') return []
  if (v.startsWith('[') && v.endsWith(']')) v = v.slice(1, -1)
  return v
    .split(',')
    .map((s) => unquote(s))
    .filter(Boolean)
}

function normalizeNumber(raw: string): string | null {
  const v = raw.trim()
  return /^\d+$/.test(v) ? String(Number(v)) : null
}

function readTickets(ticketsDir: string): Ticket[] {
  return readdirSync(ticketsDir)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((file) => {
      const fm = parseFrontMatter(readFileSync(join(ticketsDir, file), 'utf8'))
      const prefix = /^(\d+)/.exec(file)
      return {
        file,
        relative: `tickets/${file}`,
        number: prefix ? normalizeNumber(prefix[1]) : null,
        status: unquote(fm.status ?? ''),
        closedAs: unquote(fm.closed_as ?? ''),
        gist: unquote(fm.gist ?? ''),
        blockedBy: parseBlockedBy(fm.blocked_by),
      }
    })
}

function readMapLinks(mapText: string): Set<string> {
  const links = new Set<string>()
  for (const match of mapText.matchAll(/\]\(([^)]+)\)/g)) {
    let target = match[1].trim().split(/\s+/)[0].replace(/^<|>$/g, '')
    target = target.split('#')[0].split('?')[0]
    try {
      target = decodeURIComponent(target)
    } catch {}
    if (!target) continue
    links.add(posix.normalize(target.replace(/^\.\//, '')))
  }
  return links
}

export function checkMap(mapDir: string): CheckResult {
  const mapText = readFileSync(join(mapDir, 'map.md'), 'utf8')
  const tickets = readTickets(join(mapDir, 'tickets'))
  const links = readMapLinks(mapText)
  const byNumber = new Map<string, Ticket>()
  for (const ticket of tickets) {
    if (ticket.number !== null) byNumber.set(ticket.number, ticket)
  }

  const lines: string[] = []
  let errors = 0
  const error = (line: string) => {
    lines.push(line)
    errors++
  }
  const warning = (line: string) => lines.push(line)

  for (const ticket of tickets) {
    if (ticket.status !== 'open' && ticket.status !== 'closed') {
      error(`${ticket.relative}: status ${ticket.status ? `"${ticket.status}"` : '(empty)'} is not open or closed`)
    }

    if (ticket.status === 'closed') {
      if (!ticket.closedAs) error(`${ticket.relative}: closed without closed_as`)
      if (!ticket.gist) error(`${ticket.relative}: closed without gist`)
    }

    let allBlockersClosed = ticket.blockedBy.length > 0
    for (const entry of ticket.blockedBy) {
      const number = normalizeNumber(entry)
      const blocker = number === null ? undefined : byNumber.get(number)
      if (!blocker) {
        error(`${ticket.relative}: blocked_by ${entry} has no ticket file`)
        allBlockersClosed = false
      } else if (blocker.status !== 'closed') {
        allBlockersClosed = false
      }
    }

    if (ticket.status === 'open' && allBlockersClosed) {
      warning(`unblocked: ${ticket.relative}`)
    }

    if (!links.has(ticket.relative)) {
      error(`${ticket.relative}: not linked from map.md`)
    }
  }

  return { lines, errors }
}

if (import.meta.main) {
  const mapDir = process.argv[2] ?? 'docs/wayfinder/escenas'
  const result = checkMap(mapDir)
  for (const line of result.lines) console.log(line)
  process.exit(result.errors > 0 ? 1 : 0)
}
