import { describe, expect, it } from 'vitest'
import { closeDrift, ghostIndex } from './ui'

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
