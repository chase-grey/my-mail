import { useEffect, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { scrollerOf } from './views/NearEnd'

export function Card({ title, aside, children, className = '' }: { title?: ReactNode; aside?: ReactNode; children?: ReactNode; className?: string }) {
  return <section className={`card ${className}`.trim()}>
    {(title || aside) && <header className="card-head">{title && <h2>{title}</h2>}{aside}</header>}
    {children}
  </section>
}

export type MenuItem = { label: string; onSelect: () => void; disabled?: boolean }

export function Menu({ label = 'more', items, align = 'end', children }: { label?: string; items: MenuItem[]; align?: 'start' | 'end'; children?: ReactNode }) {
  const details = useRef<HTMLDetailsElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  // The list is placed against the screen, not its row, so nothing that clips the row (an open message, a rounded list) can cut it off.
  // It opens upward when there is no room below. A scroll would leave it behind, so a scroll closes it.
  useLayoutEffect(() => {
    const element = details.current
    const box = list.current
    if (!open || !element || !box) return
    const at = element.getBoundingClientRect()
    const page = document.documentElement
    const up = at.bottom + box.offsetHeight + 8 > page.clientHeight && at.top > box.offsetHeight + 8
    box.classList.toggle('is-up', up)
    box.style.top = up ? '' : `${at.bottom + 4}px`
    box.style.bottom = up ? `${page.clientHeight - at.top + 4}px` : ''
    box.style.left = align === 'start' ? `${at.left}px` : ''
    box.style.right = align === 'end' ? `${page.clientWidth - at.right}px` : ''
    const close = () => setOpen(false)
    const outside = (event: Event) => { if (!element.contains(event.target as Node)) close() }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open, align])
  return <details className={`menu menu-${align}`} ref={details} open={open}>
    <summary aria-label={label} title={label} onClick={(event) => { event.preventDefault(); setOpen((was) => !was) }}>{children ?? <Icon name="more" />}</summary>
    <div className="menu-list" role="menu" ref={list}>
      {items.map((item) => <button key={item.label} role="menuitem" type="button" disabled={item.disabled} onClick={() => { setOpen(false); item.onSelect() }}>{item.label}</button>)}
    </div>
  </details>
}

type PillGroup = Pick<HTMLElement, 'dataset' | 'querySelector'>

/**
 * Puts a group's sliding background under its current button, and says on the group whether one is showing.
 * The first placement is `still`, so the background appears where it belongs rather than sliding in from the corner;
 * once the group is `moves`, every placement after slides there.
 */
export function placePill(group: PillGroup, current: string): boolean {
  const pill = group.querySelector<HTMLElement>(':scope > .pill')
  const button = group.querySelector<HTMLElement>(current)
  // A hidden group (the rail on a phone) has nothing to measure; it starts still again once it shows.
  if (!pill || !button || !button.offsetWidth) {
    delete group.dataset.pill
    return false
  }
  pill.style.width = `${button.offsetWidth}px`
  pill.style.height = `${button.offsetHeight}px`
  pill.style.translate = `${button.offsetLeft}px ${button.offsetTop}px`
  if (!group.dataset.pill) group.dataset.pill = 'still'
  return true
}

/**
 * The toolbar pattern: the current button's background slides from the one that was current to the new one instead of jumping.
 * Give the group a ref from this, `position: relative`, and `<Pill />` as its first child; `current` finds the current button.
 * Until it has measured (and with no script at all) the current button keeps its own background.
 */
export function useSlidingPill<T extends HTMLElement>(current: string, key: unknown) {
  const group = useRef<T>(null)
  // After a still placement has painted, the next one slides.
  const settle = (element: T) => {
    if (element.dataset.pill === 'still') requestAnimationFrame(() => { if (element.dataset.pill) element.dataset.pill = 'moves' })
  }
  useLayoutEffect(() => {
    const element = group.current
    if (element && placePill(element, current)) settle(element)
  }, [current, key])
  useEffect(() => {
    const element = group.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(() => { if (placePill(element, current)) settle(element) })
    watch.observe(element)
    return () => watch.disconnect()
  }, [current])
  return group
}

export function Pill() {
  return <i className="pill" aria-hidden="true" />
}

export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  const group = useSlidingPill<HTMLDivElement>('[aria-pressed="true"]', value)
  return <div className="segmented" role="group" aria-label={label} ref={group}>
    <Pill />
    {options.map((option) => <button key={option.value} type="button" aria-pressed={value === option.value} className={value === option.value ? 'selected' : ''} onClick={() => onChange(option.value)}>{option.label}</button>)}
  </div>
}

export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <button className="switch" type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}><span>{label}</span><i aria-hidden="true" /></button>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog className="sheet" ref={dialog} aria-label={title} onCancel={onClose} onClose={onClose} onClick={(event) => { if (event.target === dialog.current) onClose() }}>
    <div className="sheet-body"><h2>{title}</h2>{children}</div>
  </dialog>
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>
}

/**
 * How far to scroll, as a row that reached above the top of the screen folds away, so the screen ends on the list where the row was
 * and not on whatever was further down. The rows under it hold still while it folds; once its top comes down to the line they rise to fill.
 * `held` is where its bottom edge was when it began to close. Never positive: the scroll only ever moves up.
 */
export function closeDrift(top: number, bottom: number, held: number, line: number): number {
  return Math.min(0, Math.max(bottom - held, top - line))
}

const rowOf = (fold: HTMLElement) => fold.closest<HTMLElement>('.item') ?? fold.parentElement
/** The highest a row's top may sit: the top of whatever scrolls, under the bar that sticks there (the row's scroll margin). */
const lineOf = (row: HTMLElement, scroller: Element | null) => (scroller?.getBoundingClientRect().top ?? 0) + (parseFloat(getComputedStyle(row).scrollMarginTop) || 0)
const scrollUp = (scroller: Element | null, by: number) => (scroller ?? window).scrollBy({ top: by, behavior: 'instant' })

/** Follows a closing row frame by frame until its top is back on screen. Returns what stops it. */
function followClose(row: HTMLElement): () => void {
  const scroller = scrollerOf(row)
  const line = lineOf(row, scroller)
  const start = row.getBoundingClientRect()
  if (start.top >= line) return () => undefined
  // Long enough for a row that leaves last in a group of rows.
  const until = performance.now() + exitMs + 500
  let frame = requestAnimationFrame(function step(now) {
    if (!row.isConnected) return
    const box = row.getBoundingClientRect()
    const drift = closeDrift(box.top, box.bottom, start.bottom, line)
    if (drift < -0.5) scrollUp(scroller, drift)
    if (box.top - drift < line - 0.5 && now < until) frame = requestAnimationFrame(step)
  })
  return () => cancelAnimationFrame(frame)
}

/**
 * Height that opens and closes smoothly. The content stays mounted just long enough to close.
 * Closing an open message never leaves the screen scrolled past where its row was: the scroll follows the row's top back into view,
 * whether the row folds away or is taken off the list in one go.
 */
export function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(open)
  const fold = useRef<HTMLDivElement>(null)
  const was = useRef(open)
  useEffect(() => {
    if (open) { setMounted(true); return }
    const timer = setTimeout(() => setMounted(false), exitMs)
    return () => clearTimeout(timer)
  }, [open])
  useLayoutEffect(() => {
    const closing = was.current && !open
    was.current = open
    const row = fold.current && rowOf(fold.current)
    if (closing && row) return followClose(row)
  }, [open])
  // A row removed while still open has no fold to follow, so the scroll goes to where it was before it is gone.
  useLayoutEffect(() => {
    const element = fold.current
    return () => {
      const row = was.current && element && rowOf(element)
      if (!row) return
      const scroller = scrollerOf(row)
      const drift = Math.min(0, row.getBoundingClientRect().top - lineOf(row, scroller))
      if (drift < -0.5) scrollUp(scroller, drift)
    }
  }, [])
  return <div className={`fold${open ? ' is-open' : ''}`} ref={fold}><div className="fold-clip">{(open || mounted) && children}</div></div>
}

/**
 * The reading pane beside a list. `id` is the message it shows; a different one starts at its top,
 * not wherever the last one was scrolled to.
 */
export function Reader({ id, children }: { id?: string; children?: ReactNode }) {
  const pane = useRef<HTMLElement>(null)
  useLayoutEffect(() => { if (pane.current) pane.current.scrollTop = 0 }, [id])
  return <section className="reader" aria-label="message" ref={pane}>{id !== undefined && <div className="reader-inner" key={id}>{children}</div>}</section>
}

/** `ms` is how long it stays; a few seconds unless what it can undo is big. */
/** With `stop` the toast is the progress of something still running: it stays up until that ends. */
export type ToastState = { key: number; text: string; undo?: () => void; stop?: () => void; ms?: number }

export function Toast({ toast, onDone }: { toast?: ToastState; onDone: () => void }) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (!toast || toast.stop) return
    const timer = setTimeout(() => done.current(), toast.ms ?? 5000)
    return () => clearTimeout(timer)
  }, [toast])
  if (!toast) return null
  return <div className="toast" role="status" key={toast.key}>
    <span>{toast.text}</span>
    {toast.undo && <button type="button" onClick={toast.undo}>undo</button>}
    {toast.stop && <button type="button" onClick={toast.stop}>stop</button>}
  </div>
}

export const exitMs = 260

type Present<T> = { key: string; item: T; leaving: boolean; until: number }

/** Where a row that just left the list belongs among the rows that stayed: right after its nearest surviving predecessor. */
export function ghostIndex(previous: string[], index: number, next: string[]): number {
  for (let before = index - 1; before >= 0; before--) {
    const at = next.indexOf(previous[before])
    if (at >= 0) return at + 1
  }
  return 0
}

/** Keeps rows that left the list around for one exit animation, in the place they left from. */
export function usePresence<T>(items: T[], keyOf: (item: T) => string, ms = exitMs): { key: string; item: T; leaving: boolean }[] {
  const shown = useRef<Present<T>[]>([])
  const [, bump] = useReducer((count: number) => count + 1, 0)
  const now = Date.now()
  const next: Present<T>[] = items.map((item) => ({ key: keyOf(item), item, leaving: false, until: 0 }))
  const live = new Set(next.map((entry) => entry.key))
  const previous = shown.current
  const previousKeys = previous.map((entry) => entry.key)
  previous.forEach((entry, index) => {
    if (live.has(entry.key)) return
    const until = entry.leaving ? entry.until : now + ms
    if (until <= now) return
    next.splice(ghostIndex(previousKeys, index, next.map((item) => item.key)), 0, { ...entry, leaving: true, until })
  })
  shown.current = next
  const soonest = next.reduce((least, entry) => entry.leaving ? Math.min(least, entry.until) : least, Infinity)
  useEffect(() => {
    if (soonest === Infinity) return
    const timer = setTimeout(bump, Math.max(0, soonest - Date.now()) + 10)
    return () => clearTimeout(timer)
  }, [soonest])
  return next
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', notify)
      return () => list.removeEventListener('change', notify)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

export type IconName = 'more' | 'refresh' | 'back' | 'inbox' | 'search' | 'receipt' | 'folder' | 'clean' | 'rules' | 'settings' | 'out' | 'keys' | 'compose' | 'close' | 'reply' | 'replyAll' | 'forward' | 'todo' | 'snooze' | 'archive' | 'archiveRule' | 'trash'

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
  switch (name) {
    case 'more':
      return <svg {...common}><circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.2" fill="currentColor" stroke="none" /></svg>
    case 'refresh':
      return <svg {...common}><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v5h-5" /></svg>
    case 'back':
      return <svg {...common}><path d="M15 5l-7 7 7 7" /></svg>
    case 'inbox':
      return <svg {...common}><path d="M4 13l2.5-7h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" /><path d="M4 13h4.5a3.5 3.5 0 0 0 7 0H20" /></svg>
    case 'search':
      return <svg {...common}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
    case 'folder':
      return <svg {...common}><path d="M3 7a1 1 0 0 1 1-1h5l2 2.5h8a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /></svg>
    case 'receipt':
      return <svg {...common}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></svg>
    case 'clean':
      return <svg {...common}><path d="M11 4l1.9 4.9L18 10.5l-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.6z" /><path d="M18.5 16v4M16.5 18h4" /></svg>
    case 'rules':
      return <svg {...common}><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
    case 'settings':
      return <svg {...common}><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" /></svg>
    case 'keys':
      return <svg {...common}><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8" /></svg>
    case 'compose':
      return <svg {...common}><path d="M12 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" /><path d="M17.5 4.5l2 2L12 14l-2.8.8.8-2.8z" /></svg>
    case 'reply':
      return <svg {...common}><path d="M10 7l-5 5 5 5" /><path d="M5 12h9a5 5 0 0 1 5 5v1" /></svg>
    case 'replyAll':
      return <svg {...common}><path d="M8 7l-5 5 5 5" /><path d="M13 7l-5 5 5 5" /><path d="M8 12h8a5 5 0 0 1 5 5v1" /></svg>
    case 'forward':
      return <svg {...common}><path d="M14 7l5 5-5 5" /><path d="M19 12h-9a5 5 0 0 0-5 5v1" /></svg>
    case 'todo':
      return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M8.4 12.3l2.5 2.5 4.7-5.2" /></svg>
    case 'snooze':
      return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
    case 'archive':
      return <svg {...common}><path d="M4 5h16v4H4z" /><path d="M5.5 9v9a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9" /><path d="M10 13h4" /></svg>
    case 'archiveRule':
      return <svg {...common}><path d="M4 5h16v4H4z" /><path d="M5.5 9v9a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9" /><path d="M12 11.5v5M9.5 14h5" /></svg>
    case 'trash':
      return <svg {...common}><path d="M5 7h14" /><path d="M9.5 7V5h5v2" /><path d="M7 7l.8 12h8.4L17 7" /></svg>
    case 'close':
      return <svg {...common}><path d="M6 6l12 12M18 6L6 18" /></svg>
    case 'out':
      return <svg {...common}><path d="M14 5h5v5M19 5l-8 8" /><path d="M11 6H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-5" /></svg>
  }
}
