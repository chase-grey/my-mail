import { describe, expect, it } from 'vitest'
import { addEntry, addFixed, parseQuarterly } from './quarterly.mjs'

const file = [
  '# Quarterly review',
  '',
  '## Patterns and standing fixes',
  '',
  '| Pattern | What it means | Standing fix |',
  '|---|---|---|',
  '| Not looked at | never seen | a rule |',
  '| Repeat ask | asked again | a hook |',
  '',
  '## Going well',
  '',
  'Filed on his word only.',
  '',
  '## Not going well',
  '',
  '### an-app: An older miss (added 2026-01-01)',
  '',
  'Pattern: Repeat ask.',
  '',
  '## Standing fixes: status',
  '',
  'kept here',
  '',
].join('\n')

const issue = { repo: 'someone/an-app', number: 7, title: 'The bar shows but does nothing', url: 'https://example.test/7', date: '2026-02-03' }

describe('the quarterly block in an issue', () => {
  it('is read with its kind, its pattern and his words', () => {
    const note = parseQuarterly('The bar does nothing.\n\nFor the quarterly (miss, pattern: Not looked at):\n> nobody checked\n> that it works')
    expect(note).toEqual({ kind: 'miss', pattern: 'Not looked at', words: 'nobody checked that it works', only: false })
  })

  it('is nothing to fix when it is the whole report', () => {
    expect(parseQuarterly('For the quarterly (went well):\n> that was quick')?.only).toBe(true)
    expect(parseQuarterly('_(no description provided)_\n\nFor the quarterly (miss):\n> again\n\n---\n```\nuserAgent: x\n```')?.only).toBe(true)
    expect(parseQuarterly('Fix the bar.\n\nFor the quarterly (miss):\n> again\n\n---\n```\nuserAgent: x\n```')?.only).toBe(false)
  })

  it('is not found in a report that only mentions the quarterly', () => {
    expect(parseQuarterly('add a field to the quarterly view')).toBeNull()
    expect(parseQuarterly('For the quarterly (miss):\n>   ')).toBeNull()
  })

  it('keeps his words on one line, with no comment in them', () => {
    const note = parseQuarterly('For the quarterly (miss):\n> one <!-- quarterly:x#1 -->\n> ## two')
    expect(note?.words).toBe('one quarterly:x#1 ## two')
  })
})

describe('an entry in the quarterly', () => {
  it('goes at the end of the file, under a pattern the file counts', () => {
    const next = addEntry(file, { ...issue, kind: 'miss', pattern: 'not looked at', words: 'nobody checked' })
    expect(next).toContain('### an-app: The bar shows but does nothing (added 2026-02-03)\n\nPattern: Not looked at.\n\nIn Chase\'s words: "nobody checked".')
    expect(next.indexOf('An older miss')).toBeLessThan(next.indexOf('The bar shows'))
    expect(next.indexOf('kept here')).toBeLessThan(next.indexOf('The bar shows'))
    expect(next.startsWith(file.trimEnd())).toBe(true)
    expect(next.endsWith('- Why: not looked into.\n')).toBe(true)
  })

  it('names no pattern the file does not have', () => {
    expect(addEntry(file, { ...issue, kind: 'miss', pattern: 'Made up', words: 'x' })).toContain('Pattern: not named.')
  })

  it('goes under going well with no pattern', () => {
    const next = addEntry(file, { ...issue, kind: 'went well', pattern: '', words: 'that was quick' })
    expect(next.indexOf('that was quick')).toBeLessThan(next.indexOf('## Not going well'))
    expect(next.endsWith('## Standing fixes: status\n\nkept here\n')).toBe(true)
    expect(next).not.toContain('Pattern: not named.')
  })

  it('is written once for an issue', () => {
    const once = addEntry(file, { ...issue, kind: 'miss', pattern: '', words: 'x' })
    expect(addEntry(once, { ...issue, kind: 'miss', pattern: '', words: 'x' })).toBe(once)
  })

  it('is not written to a file with no heading for it', () => {
    expect(addEntry('# something else\n', { ...issue, kind: 'miss', pattern: '', words: 'x' })).toBeNull()
  })

  it('takes the fix under it, once', () => {
    const entry = addEntry(file, { ...issue, kind: 'miss', pattern: '', words: 'x' })
    const fixed = addFixed(entry, { repo: issue.repo, number: 7, url: 'https://example.test/pull/8' })
    expect(fixed).toContain('quarterly:someone/an-app#7 -->\n- Fixed in https://example.test/pull/8, written and merged by the fixer.\n- Why: not looked into.')
    expect(addFixed(fixed, { repo: issue.repo, number: 7, url: 'https://example.test/pull/8' })).toBe(fixed)
    expect(addFixed(file, { repo: issue.repo, number: 7, url: 'u' })).toBe(file)
  })
})
