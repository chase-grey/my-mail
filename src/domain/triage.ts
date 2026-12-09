import { codeOf } from './codes'
import { actions, categories, type Action, type Category, type Message, type SharedVerdict, type Triage } from './types'

const order: Record<Category, number> = Object.fromEntries(categories.map((category, index) => [category, index])) as Record<Category, number>

/** `pending` is mail with no verdict yet that a model is about to sort. */
export type Triaged = { message: Message; triage?: Triage; pending?: boolean }

/** A code I am waiting on first, then things that need me, then things to know, then things to skim; newest first within a group. */
export function rankTriaged(items: Triaged[], now = new Date().toISOString()): Triaged[] {
  return [...items].sort((a, b) => {
    const rank = (item: Triaged) => holdsCode(item.message, now) ? -1 : item.triage ? order[item.triage.category] : order.fyi
    const byRank = rank(a) - rank(b)
    if (byRank) return byRank
    return b.message.receivedAt.localeCompare(a.message.receivedAt)
  })
}

export const quietCategories: Category[] = ['newsletter', 'promo', 'notification', 'receipt', 'spam']
export const needsMeCategories: Category[] = ['reply', 'action', 'waiting']

/** Below this the verdict is shown to me instead of acted on, whoever made it. */
export const unsureBelow = 0.6

/**
 * Mail that still needs eyes: replies, actions, flagged, important, unread verdicts, and anything the classifier was unsure about.
 * Old mail never does, whatever flag, importance or category it still carries.
 * Mail whose verdict is on its way waits for it; mail no model will sort needs me.
 * Mail with a code in it always does, whatever it was sorted as.
 */
export function needsMe(item: Triaged, now = new Date().toISOString()): boolean {
  const { message, triage } = item
  if (isOld(message, now)) return false
  if (message.flagged || message.importance === 'high' || codeOf(message)) return true
  if (!triage) return !item.pending
  if (needsMeCategories.includes(triage.category) || triage.needsReply) return true
  return triage.confidence < unsureBelow
}

/** Split the inbox into what needs me and what is probably fine, each ranked. */
export function groupInbox(items: Triaged[], now = new Date().toISOString()): { needsMe: Triaged[]; probablyFine: Triaged[] } {
  const ranked = rankTriaged(items, now)
  return { needsMe: ranked.filter((item) => needsMe(item, now)), probablyFine: ranked.filter((item) => !needsMe(item, now)) }
}

/** How sure a verdict has to be before mail is put away, or a sender given a rule, without a tap. */
export const sureAt = 0.85

/**
 * Only sure verdicts clear mail on their own. Replies, actions, and anything flagged stay.
 * So does mail that came out of junk: who it says it is from cannot be trusted, so nothing files it without a tap.
 */
export function autoArchivable(message: Message, triage: Triage, minimumConfidence = sureAt): boolean {
  if (message.fromJunk) return false
  if (message.flagged || message.importance === 'high' || codeOf(message)) return false
  if (triage.needsReply || triage.suggested !== 'archive') return false
  if (!quietCategories.includes(triage.category)) return false
  return triage.confidence >= minimumConfidence
}

/** Mail older than this is never sent to Jev or Claude. Whatever it once asked for, the moment has passed. */
export const oldAfterDays = 30

export function isOld(message: Message, now: string, days = oldAfterDays): boolean {
  return message.receivedAt < new Date(new Date(now).getTime() - days * 86_400_000).toISOString()
}

/**
 * Mail carrying a sign-in or verification code I may be waiting on. Nothing puts it away for me: no rule, no sender history, no sorter.
 * Once the mail is old the code is long dead and it is mail like any other.
 */
export function holdsCode(message: Message, now: string): boolean {
  return !isOld(message, now) && Boolean(codeOf(message))
}

/** A verdict from the code alone, so no model is paid to sort mail that is staying anyway. */
export function codeTriage(message: Message, now: string): Triage | undefined {
  if (!holdsCode(message, now)) return undefined
  return { messageId: message.id, category: 'notification', summary: '', needsReply: false, suggested: 'keep', confidence: 1, source: 'code', triagedAt: now }
}

/** A verdict from age alone: old mail sits under probably fine without a model. It is never auto-archived and never written to Outlook. */
export function ageTriage(message: Message, now: string): Triage | undefined {
  if (!isOld(message, now)) return undefined
  return { messageId: message.id, category: 'fyi', summary: '', needsReply: false, suggested: 'archive', confidence: 1, source: 'age', triagedAt: now }
}

export type RunSummary = {
  inbox: number
  needReply: number
  byRules: number
  autoArchived: number
  returned: number
  /** How many verdicts came without a language model this run: Outlook categories, sender history, Jev. */
  withoutModel: number
  /** How many of the auto-archived went to the receipts folder instead of the archive. */
  filed?: number
  /** Sender rules the sorter made this run from what it auto-archived. */
  newRules?: number
  /** Mail brought into the inbox from Outlook's junk folder this run. */
  fromJunk?: number
}

export function summarize(items: Triaged[], counts: Pick<RunSummary, 'byRules' | 'autoArchived' | 'returned' | 'withoutModel'>): RunSummary {
  return {
    inbox: items.length,
    needReply: items.filter((item) => item.triage?.needsReply).length,
    ...counts,
  }
}

export const categoryLabel: Record<Category, string> = {
  reply: 'needs a reply',
  action: 'needs something',
  waiting: 'waiting on them',
  fyi: 'fyi',
  receipt: 'receipt',
  notification: 'notification',
  newsletter: 'newsletter',
  promo: 'promo',
  spam: 'spam',
}

const isCategory = (value: string): value is Category => (categories as readonly string[]).includes(value)

const isAction = (value: unknown): value is Action => typeof value === 'string' && (actions as readonly string[]).includes(value)

/** What goes onto the message for the other devices. */
export function sharedOf(triage: Triage): SharedVerdict {
  return { category: triage.category, summary: triage.summary, needsReply: triage.needsReply, suggested: triage.suggested, task: triage.task, confidence: triage.confidence }
}

/**
 * The text written onto the message. Short keys: it rides along with every read of the mail.
 * `fromJunk` adds the mark that the mail came out of junk, with or without a verdict beside it, so every device knows.
 */
export function writeShared(verdict: SharedVerdict | undefined, fromJunk = false): string {
  const mark = fromJunk ? { j: true } : {}
  if (!verdict) return JSON.stringify(mark)
  return JSON.stringify({ c: verdict.category, s: verdict.summary || undefined, r: verdict.needsReply || undefined, a: verdict.suggested, t: verdict.task || undefined, p: Math.round(verdict.confidence * 100) / 100, ...mark })
}

/** Whether the text on a message carries the mark that it came out of junk. */
export function readJunk(text: unknown): boolean {
  if (typeof text !== 'string' || !text) return false
  try {
    return (JSON.parse(text) as { j?: unknown } | null)?.j === true
  } catch {
    return false
  }
}

/** The batch with the mark put back on mail known to have come out of junk, when a read of the mailbox came back without it. */
export function withJunkMarks(batch: Message[], junk: ReadonlySet<string>): Message[] {
  return batch.map((message) => !message.fromJunk && junk.has(message.id) ? { ...message, fromJunk: true } : message)
}

/** A verdict read back off a message. Anything that is not one of ours is ignored. */
export function readShared(text: unknown): SharedVerdict | undefined {
  if (typeof text !== 'string' || !text) return undefined
  try {
    const raw = JSON.parse(text) as { c?: unknown; s?: unknown; r?: unknown; a?: unknown; t?: unknown; p?: unknown }
    if (typeof raw.c !== 'string' || !isCategory(raw.c)) return undefined
    const needsReply = raw.r === true || raw.c === 'reply'
    return {
      category: raw.c,
      summary: typeof raw.s === 'string' ? raw.s : '',
      needsReply,
      suggested: isAction(raw.a) ? raw.a : needsReply ? 'reply' : 'keep',
      task: typeof raw.t === 'string' && raw.t ? raw.t : undefined,
      confidence: typeof raw.p === 'number' && Number.isFinite(raw.p) ? Math.min(1, Math.max(0, raw.p)) : 1,
    }
  } catch {
    return undefined
  }
}

/** Whether a verdict still has to be written onto its message: it says something the message does not already carry. */
export function worthSharing(message: Message, triage: Triage): boolean {
  if (triage.source === 'age') return false
  if (message.verdict) return writeShared(message.verdict) !== writeShared(sharedOf(triage))
  // Read off the category alone, with nothing added since: the message already says all of it.
  return !(triage.source === 'outlook' && !triage.summary)
}

/** A verdict the message already carries, written by this app on another device: the whole of it, or at least its category. */
export function outlookTriage(message: Message, triagedAt: string): Triage | undefined {
  if (message.verdict) return { messageId: message.id, ...message.verdict, source: 'outlook', triagedAt }
  const category = message.categories.find(isCategory)
  if (!category) return undefined
  const needsReply = category === 'reply'
  return { messageId: message.id, category, summary: '', needsReply, suggested: needsReply ? 'reply' : category === 'action' ? 'task' : category === 'waiting' ? 'keep' : category === 'spam' ? 'delete' : 'archive', confidence: 1, source: 'outlook', triagedAt }
}

/** Keep triage only for messages still in the inbox so the cache cannot grow forever. */
export function pruneTriage(cache: Record<string, Triage>, messages: Message[]): Record<string, Triage> {
  const live = new Set(messages.map((message) => message.id))
  return Object.fromEntries(Object.entries(cache).filter(([id]) => live.has(id)))
}
