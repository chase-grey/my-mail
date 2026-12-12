import { afterEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Segmented } from './ui'
import { Shell } from './views/Shell'

afterEach(() => vi.unstubAllGlobals())

// The pill is in the markup from the start, behind the buttons, and the current button keeps its own mark until it is measured.
it('gives the segmented control a sliding background under its buttons', () => {
  const html = renderToStaticMarkup(<Segmented label="folder" value="b" onChange={() => {}} options={[{ value: 'a', label: 'sent' }, { value: 'b', label: 'drafts' }]} />)
  expect(html).toMatch(/^<div class="segmented"[^>]*><i class="pill" aria-hidden="true"><\/i><button/)
  expect(html).toMatch(/aria-pressed="true" class="selected">drafts</)
})

it('gives the screen rail a sliding background under its buttons', () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
  const html = renderToStaticMarkup(<Shell view="rules" views={['inbox', 'rules', 'settings']} busy={false} canRefresh links={[]} onView={() => {}} onRefresh={() => {}}><p>body</p></Shell>)
  expect(html).toMatch(/<nav class="rail" aria-label="screens"><i class="pill" aria-hidden="true"><\/i>/)
  expect(html).toMatch(/class="is-current" aria-current="page">[^]*?rules</)
})
