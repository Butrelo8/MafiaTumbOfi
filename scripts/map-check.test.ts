import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { checkMap } from './map-check'

const fixture = (name: string) => join(import.meta.dir, 'fixtures', 'map-check', name)

describe('map-check', () => {
  test('clean map: no lines and exit 0', () => {
    const result = checkMap(fixture('ok'))
    expect(result.lines).toEqual([])
    expect(result.errors).toBe(0)
  })

  test('rule 1: status not open or closed is an error', () => {
    const result = checkMap(fixture('invalid-status'))
    expect(result.lines).toEqual(['tickets/01-bad.md: status "wip" is not open or closed'])
    expect(result.errors).toBe(1)
  })

  test('rule 2: closed ticket with empty closed_as or gist is an error', () => {
    const result = checkMap(fixture('closed-empty'))
    expect(result.lines).toEqual([
      'tickets/01-no-closed-as.md: closed without closed_as',
      'tickets/02-no-gist.md: closed without gist',
    ])
    expect(result.errors).toBe(2)
  })

  test('rule 3: blocked_by naming a ticket with no file is an error', () => {
    const result = checkMap(fixture('missing-blocker'))
    expect(result.lines).toEqual(['tickets/01-blocked.md: blocked_by 99 has no ticket file'])
    expect(result.errors).toBe(1)
  })

  test('rule 4: open ticket whose blockers are all closed warns, exit 0', () => {
    const result = checkMap(fixture('unblocked'))
    expect(result.lines).toEqual(['unblocked: tickets/02-next.md'])
    expect(result.errors).toBe(0)
  })

  test('rule 4 pass: open ticket with one blocker still open does not warn', () => {
    const result = checkMap(fixture('still-blocked'))
    expect(result.lines).toEqual([])
    expect(result.errors).toBe(0)
  })

  test('rule 4 pass: open ticket with no blocked_by does not warn', () => {
    const result = checkMap(fixture('ok'))
    expect(result.lines.some((line) => line.startsWith('unblocked:'))).toBe(false)
  })

  test('rule 5: ticket file not linked from map.md is an error', () => {
    const result = checkMap(fixture('unlinked'))
    expect(result.lines).toEqual(['tickets/02-orphan.md: not linked from map.md'])
    expect(result.errors).toBe(1)
  })
})
