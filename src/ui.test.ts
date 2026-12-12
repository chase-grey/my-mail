import { describe, expect, it } from 'vitest'
import { closeDrift, ghostIndex, placePill } from './ui'

describe('placePill', () => {
  type Box = { offsetLeft: number; offsetTop: number; offsetWidth: number; offsetHeight: number }
  const toolbar = () => {
    const pill = { style: {} as Record<string, string> }
    let current: Box | null = null
    const group = { dataset: {} as Record<string, string>, querySelector: (selector: string) => selector === ':scope > .pill' ? pill : current }
    return { pill, group, pick: (box: Box | null) => { current = box }, place: () => placePill(group as unknown as Parameters<typeof placePill>[0], '[aria-current="page"]') }
  }

  it('first sits still under the current button, so it does not slide in from the corner', () => {
    const { pill, group, pick, place } = toolbar()
    pick({ offsetLeft: 12, offsetTop: 60, offsetWidth: 160, offsetHeight: 40 })
    expect(place()).toBe(true)
    expect(pill.style).toEqual({ width: '160px', height: '40px', translate: '12px 60px' })
    expect(group.dataset.pill).toBe('still')
  })

  it('slides from the last current button to the new one once it is moving', () => {
    const { pill, group, pick, place } = toolbar()
    pick({ offsetLeft: 12, offsetTop: 60, offsetWidth: 160, offsetHeight: 40 })
    place()
    group.dataset.pill = 'moves'
    pick({ offsetLeft: 12, offsetTop: 140, offsetWidth: 160, offsetHeight: 40 })
    expect(place()).toBe(true)
    expect(pill.style.translate).toBe('12px 140px')
    expect(group.dataset.pill).toBe('moves')
  })

  it('hands the background back to the button when there is nothing to sit under', () => {
    const { group, pick, place } = toolbar()
    pick({ offsetLeft: 12, offsetTop: 60, offsetWidth: 160, offsetHeight: 40 })
    place()
    group.dataset.pill = 'moves'
    pick(null)
    expect(place()).toBe(false)
    expect(group.dataset.pill).toBeUndefined()
    // Hidden, as the rail is on a phone: when it shows again it starts still.
    pick({ offsetLeft: 0, offsetTop: 0, offsetWidth: 0, offsetHeight: 0 })
    expect(place()).toBe(false)
    expect(group.dataset.pill).toBeUndefined()
  })
})

it('keeps a row that left in the place it left from', () => {
  expect(ghostIndex(['a', 'b', 'c'], 1, ['a', 'c'])).toBe(1)
  expect(ghostIndex(['a', 'b', 'c'], 0, ['b', 'c'])).toBe(0)
  expect(ghostIndex(['a', 'b', 'c'], 2, ['a', 'b'])).toBe(2)
  // Its neighbour left too: fall back to the nearest row that stayed.
  expect(ghostIndex(['a', 'b', 'c'], 2, ['a'])).toBe(1)
})

describe('closeDrift', () => {
  // An open message 2000 tall, read to its end: its top is far above the bar that ends at 52, its bottom edge at 700.
  it('holds the rows under a folding message still while it is taller than the screen above it', () => {
    expect(closeDrift(-1300, 500, 700, 52)).toBe(-200)
  })

  it('stops at the row’s top, so the screen ends on the list where the message was', () => {
    expect(closeDrift(-100, 52, 700, 52)).toBe(-152)
    expect(closeDrift(52, 52, 700, 52)).toBe(0)
  })

  it('leaves the scroll alone when the row’s top is already on screen', () => {
    expect(closeDrift(120, 300, 900, 52)).toBe(0)
  })
})
