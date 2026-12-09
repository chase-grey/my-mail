import { useRef, useState } from 'react'
import { describeCleared, describeGroup, likelyNoise, type SenderGroup } from '../domain/cleanup'
import { ruleActionLabel } from '../domain/rules'
import { categoryLabel } from '../domain/triage'
import type { Rule } from '../domain/types'
import { Card, Empty, Menu } from '../ui'

export type CleanupState = {
  scanned: number
  total?: number
  groups: SenderGroup[]
  /** Mail past thirty days that one press would archive, and the flagged mail it would leave. */
  old: { count: number; unread: number; flagged: number }
  /** Senders I said are not noise. They are never suggested. */
  notNoise?: string[]
  /** Rules made without my asking in the last week, newest first. */
  made?: Rule[]
  /** How many the old mail sweep has archived this visit and can still bring back. */
  swept?: number
  done: boolean
  working?: string
}

export type CleanupActions = {
  scan: () => Promise<void>
  archiveSender: (group: SenderGroup) => Promise<void>
  deleteSender: (group: SenderGroup) => Promise<void>
  /** Archive everything from the sender and add a rule so the next one never lands. */
  blockSender: (group: SenderGroup, action: 'archive' | 'delete') => Promise<void>
  /** Put a cleared sender's mail back in the inbox and drop the rule made with it. */
  undoSender: (group: SenderGroup) => Promise<void>
  unsubscribe: (group: SenderGroup) => Promise<string>
  /** Take away a rule made without my asking. Its sender is not given another. */
  removeRule: (rule: Rule) => Promise<void>
  /** Say a sender is not noise, so it is not suggested for a rule again; false takes that back. */
  markNotNoise: (group: SenderGroup, on: boolean) => Promise<void>
  /** Archive all mail older than thirty days, unread included. Flagged mail stays. */
  archiveOld: () => Promise<void>
  undoOld: () => Promise<void>
}

function SenderRow({ group, noise, marked, onMark, onError, actions }: { group: SenderGroup; noise: boolean; marked?: boolean; onMark?: (on: boolean) => void; onError: (text?: string) => void; actions: CleanupActions }) {
  const [working, setWorking] = useState(false)
  const [note, setNote] = useState<string>()
  // Nothing below a row moves when it is acted on: the row keeps the height it had when it was pressed.
  const item = useRef<HTMLLIElement>(null)
  const [held, setHeld] = useState<number>()
  const done = Boolean(group.cleared || marked)
  const perform = (work: () => Promise<void>) => {
    setHeld(item.current?.getBoundingClientRect().height)
    setWorking(true); onError(undefined)
    void work().catch((error: unknown) => onError(error instanceof Error ? error.message.toLowerCase() : 'that failed')).finally(() => setWorking(false))
  }
  const mark = (on: boolean) => perform(async () => { await actions.markNotNoise(group, on); onMark?.(on) })
  return <li ref={item} className={`row sender${working ? ' is-working' : ''}${done ? ' is-cleared' : ''}`} style={done && held ? { minHeight: held } : undefined}>
    <div className="row-main">
      <span className="row-title" title={group.address}>{group.name}{group.kind && <span className={`chip${noise ? '' : ' is-quiet'}`}>{categoryLabel[group.kind]}</span>}</span>
      {done
        ? <small className="sender-done" role="status">{group.cleared ? describeCleared(group) : 'not noise'}</small>
        : <small>{[describeGroup(group), note].filter(Boolean).join(' · ')}</small>}
    </div>
    {/* The row's own buttons stay in place, hidden, under undo, so the name beside them wraps the same as before. */}
    <div className="row-hold">
      <div className="row-buttons">
        <button type="button" className={noise ? 'is-suggested' : ''} disabled={working || done} onClick={() => perform(() => actions.blockSender(group, 'archive'))}>archive all + rule</button>
        <Menu label={`more for ${group.name}`} items={[
          ...(noise ? [{ label: 'not noise', onSelect: () => mark(true) }] : []),
          { label: 'archive all', onSelect: () => perform(() => actions.archiveSender(group)) },
          { label: 'unsubscribe', onSelect: () => perform(async () => setNote(await actions.unsubscribe(group))) },
          { label: 'delete all + rule', onSelect: () => perform(() => actions.blockSender(group, 'delete')) },
          { label: 'delete all', onSelect: () => perform(() => actions.deleteSender(group)) },
        ]} />
      </div>
      {done && <div className="row-buttons">
        <button type="button" disabled={working} onClick={() => group.cleared ? perform(() => actions.undoSender(group)) : mark(false)}>undo</button>
      </div>}
    </div>
  </li>
}

/** A rule made on its own some earlier time: the mail it took is long archived, so only the rule can go. */
function MadeRow({ rule, onError, actions }: { rule: Rule; onError: (text?: string) => void; actions: CleanupActions }) {
  const [working, setWorking] = useState(false)
  const remove = () => {
    setWorking(true); onError(undefined)
    void actions.removeRule(rule).catch((error: unknown) => onError(error instanceof Error ? error.message.toLowerCase() : 'that failed')).finally(() => setWorking(false))
  }
  return <li className={`row sender${working ? ' is-working' : ''}`}>
    <div className="row-main"><span className="row-title">{rule.from}</span><small>{ruleActionLabel[rule.action]}</small></div>
    <div className="row-buttons"><button type="button" disabled={working} onClick={remove}>remove rule</button></div>
  </li>
}

export function CleanupView({ state, actions, onError }: { state: CleanupState; actions: CleanupActions; onError: (text?: string) => void }) {
  const [showAll, setShowAll] = useState(false)
  const [showMade, setShowMade] = useState(false)
  // A sender marked this visit keeps its row where it was; the next scan lists it with everyone else.
  const [marked, setMarked] = useState<string[]>([])
  const isMarked = (group: SenderGroup) => marked.includes(group.address)
  const suggested = (group: SenderGroup) => likelyNoise(group, state.notNoise)
  // A sender cleared by a rule made on its own this visit is listed with the rules made, where its undo brings the mail back.
  const made = state.made ?? []
  const madeFor = new Set(made.map((rule) => rule.from))
  const byItself = (group: SenderGroup) => Boolean(group.cleared && group.ruled && madeFor.has(group.address))
  const cleared = new Map(state.groups.filter(byItself).map((group) => [group.address, group]))
  const madeShown = showMade ? made : made.slice(0, 15)
  // A sender stays in the section it was first listed in until the next scan, whatever happens to its mail in between.
  const [placed, setPlaced] = useState<Record<string, boolean>>({})
  const inNoise = (group: SenderGroup) => placed[group.address] ?? suggested(group)
  const unplaced = state.done ? state.groups.filter((group) => !(group.address in placed)) : []
  if (unplaced.length) setPlaced({ ...placed, ...Object.fromEntries(unplaced.map((group) => [group.address, suggested(group)])) })
  if (!state.done && Object.keys(placed).length) setPlaced({})
  // Old mail keeps its card for the visit once it has been shown, so clearing the last of it moves nothing up.
  const hasOld = state.old.count > 0 || Boolean(state.swept)
  const [hadOld, setHadOld] = useState(false)
  if (hasOld !== hadOld && (hasOld || !state.done)) setHadOld(hasOld)
  const noise = state.groups.filter((group) => !byItself(group) && inNoise(group))
  const left = (groups: SenderGroup[]) => groups.filter((group) => !group.cleared)
  const rest = state.groups.filter((group) => !byItself(group) && !inNoise(group))
  const row = (group: SenderGroup) => <SenderRow key={group.address} group={group} noise={suggested(group)} marked={isMarked(group)} onMark={(on) => setMarked((current) => on ? [...current, group.address] : current.filter((address) => address !== group.address))} onError={onError} actions={actions} />
  const shown = showAll ? rest : rest.slice(0, 15)

  if (!state.done) {
    return <Card title="clean up">
      <p className="status is-busy" aria-live="polite">{state.working ?? (state.scanned ? `read ${state.scanned} messages` : 'reading the inbox')}</p>
    </Card>
  }

  return <>
    <p className="status" aria-live="polite">{state.working ?? `${state.total ?? state.scanned} in inbox · ${left(state.groups).length} senders`}</p>

    {made.length > 0 && <Card title="rules made" className="is-wide" aside={<span className="count">{made.length}</span>}>
      <ul className="rows">{madeShown.map((rule) => cleared.has(rule.from!) ? row(cleared.get(rule.from!)!) : <MadeRow key={rule.id} rule={rule} onError={onError} actions={actions} />)}</ul>
      {made.length > madeShown.length && <div className="actions"><button className="link" type="button" onClick={() => setShowMade(true)}>show all {made.length}</button></div>}
    </Card>}

    {(hasOld || hadOld) && <Card title="old mail" className="is-wide">
      {(state.old.count > 0 || !state.swept) && <div className="suggest">
        <span>{[`${state.old.count.toLocaleString()} older than 30 days`, state.old.unread > 0 && `${state.old.unread.toLocaleString()} unread`, state.old.flagged > 0 && `${state.old.flagged.toLocaleString()} flagged stay`].filter(Boolean).join(' · ')}</span>
        <button className="primary" type="button" disabled={Boolean(state.working) || !state.old.count} onClick={() => void actions.archiveOld()}>archive all</button>
      </div>}
      {Boolean(state.swept) && <div className="suggest">
        <span>archived {state.swept!.toLocaleString()}</span>
        <button className="secondary" type="button" disabled={Boolean(state.working)} onClick={() => void actions.undoOld()}>undo</button>
      </div>}
    </Card>}

    <Card title="probably noise" aside={left(noise).filter((group) => !isMarked(group)).length > 0 && <span className="count">{left(noise).filter((group) => !isMarked(group)).reduce((sum, group) => sum + group.count, 0)} messages</span>}>
      {noise.length
        ? <ul className="rows">{noise.map(row)}</ul>
        : <Empty>nothing looks like noise</Empty>}
    </Card>

    <Card title="everyone else" aside={left(rest).length > 0 && <span className="count">{left(rest).length} senders</span>}>
      {rest.length
        ? <>
          <ul className="rows">{shown.map(row)}</ul>
          {rest.length > shown.length && <div className="actions"><button className="link" type="button" onClick={() => setShowAll(true)}>show all {rest.length}</button></div>}
        </>
        : <Empty>no one else</Empty>}
    </Card>

    <div className="actions"><button className="plain" type="button" disabled={Boolean(state.working)} onClick={() => { setMarked([]); void actions.scan() }}>read again</button></div>
  </>
}
