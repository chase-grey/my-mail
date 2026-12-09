import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { CleanupView, type CleanupActions, type CleanupState } from './CleanupView'

const nothing = async () => {}
const actions: CleanupActions = { scan: nothing, archiveSender: nothing, deleteSender: nothing, blockSender: nothing, undoSender: nothing, unsubscribe: async () => '', archiveOld: nothing, undoOld: nothing, markNotNoise: nothing, removeRule: nothing }
const state = (over: Partial<CleanupState>): CleanupState => ({ scanned: 0, groups: [], old: { count: 0, unread: 0, flagged: 0 }, done: true, ...over })
const render = (over: Partial<CleanupState>) => renderToStaticMarkup(<CleanupView state={state(over)} actions={actions} onError={() => {}} />)

it('offers all old mail in one press, unread included', () => {
  const html = render({ old: { count: 4212, unread: 3900, flagged: 3 } })
  expect(html).toContain('old mail')
  expect(html).toContain(`${(4212).toLocaleString()} older than 30 days · ${(3900).toLocaleString()} unread · 3 flagged stay`)
  expect(html).toContain('archive all')
  expect(html).not.toContain('undo')
})

it('says which rules were made without a tap, with a way to take each back', () => {
  const sample = { id: 'm1', from: { name: 'Shop', address: 'deals@shop.example.com' }, subject: 'sale', preview: '', receivedAt: '2026-12-01T00:00:00Z', isRead: false, flagged: false }
  const group = { address: sample.from.address, name: 'Shop', count: 12, unread: 12, flagged: 0, latest: sample.receivedAt, oldest: sample.receivedAt, ids: ['m1'], sample, kind: 'promo' as const, kindConfidence: 0.95, cleared: 'archive' as const, ruled: true }
  const rule = (id: string, from: string) => ({ id, from, action: 'archive' as const, enabled: true, createdAt: '2026-12-08T00:00:00Z', hits: 0, auto: true })
  const html = render({ groups: [group], made: [rule('r1', group.address), rule('r2', 'news@other.example.com')] })
  expect(html).toContain('rules made')
  // Cleared this visit: the mail can still come back. It is listed once, not again under probably noise.
  expect(html.match(/archived 12 · rule added/g)).toHaveLength(1)
  expect(html).toContain('undo')
  expect(html).toContain('nothing looks like noise')
  // Made earlier, from the inbox: only the rule is left to take away.
  expect(html).toContain('news@other.example.com')
  expect(html).toContain('remove rule')
  expect(render({})).not.toContain('rules made')
})

it('keeps an undo once the old mail is gone, and shows nothing when there was none', () => {
  const swept = render({ swept: 4212 })
  expect(swept).toContain(`archived ${(4212).toLocaleString()}`)
  expect(swept).toContain('undo')
  expect(swept).not.toContain('older than 30 days')
  expect(render({})).not.toContain('old mail')
})

// AGENTS.md, "clean up holds still": a confirmed row is the size it was, so nothing below it moves.
it('keeps a cleared sender\'s chip and buttons in the row, under undo', () => {
  const message = { id: 'a', from: { name: 'Trail Club', address: 'news@trail.example.com' }, subject: 'This week', preview: '', receivedAt: '2026-12-01T00:00:00Z', isRead: false, flagged: false }
  const group = { address: message.from.address, name: message.from.name, count: 4, unread: 4, flagged: 0, latest: message.receivedAt, oldest: message.receivedAt, ids: ['a'], sample: message, kind: 'newsletter' as const, kindConfidence: 0.9 }
  const html = render({ groups: [{ ...group, cleared: 'archive', ruled: true }] })
  expect(html).toContain('archived 4 · rule added')
  expect(html).toContain('undo')
  expect(html).toContain('class="chip"')
  expect(html).toMatch(/<button[^>]*disabled[^>]*>archive all \+ rule</)
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8')
  expect(css).not.toMatch(/\.sender\.is-cleared[^{]*\{[^}]*display:\s*none/)
  expect(css).toMatch(/\.sender-done \{[^}]*white-space: nowrap/)
})
