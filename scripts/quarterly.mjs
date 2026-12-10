/**
 * The quarterly: Chase's running list of what went well and what did not in how
 * the AI that builds his apps works with him. It is one file on this pc, outside
 * every repo (`~/.claude/quarterly-review.md`), read out at a review. It is not a
 * screen or a feature of any app.
 *
 * He says "add it to the quarterly" to an app's chat as readily as to a session
 * at the desk. The chat cannot reach the file, so it puts what he said into the
 * issue as a block of its own:
 *
 *   For the quarterly (miss, pattern: Not looked at):
 *   > his words, as he said them
 *
 * and this is where the fixer reads that block and writes the entry. The script
 * does it, never the model: the model's fence is what it was, and the only words
 * that reach the file are the ones in the block, on one line, inside quotes. An
 * issue that is nothing but the block has nothing to fix: it is written down and
 * closed.
 *
 * my-brain, my-mail and workout-tracker carry this same file.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const QUARTERLY_FILE = process.env.QUARTERLY_FILE || path.join(os.homedir(), '.claude', 'quarterly-review.md')

const BLOCK = /^For the quarterly \((miss|went well)(?:, pattern: ([^)\n]{1,60}))?\):[ \t]*\r?\n((?:>[^\n]*(?:\r?\n|$))+)/m
// What workout-tracker's backend puts under a report: a rule, then the device's details in a fence.
const CONTEXT_TAIL = /(^|\n)---\r?\n```[\s\S]*```\s*$/
const NO_BODY = /^(_?\(no description( provided)?\)_?)?$/
const WORDS_LIMIT = 2000

/** One line, with nothing that could open a heading, a comment or a second entry. */
function oneLine(text, limit) {
  return String(text ?? '').replace(/<!--|-->/g, '').replace(/\s+/g, ' ').trim().slice(0, limit)
}

/**
 * The quarterly block in an issue's body, or null when it has none.
 * `only` is true when the block is the whole report, so there is nothing to fix.
 */
export function parseQuarterly(body) {
  const text = String(body ?? '')
  const found = BLOCK.exec(text)
  if (!found) return null
  const words = oneLine(found[3].split(/\r?\n/).map((line) => line.replace(/^>\s?/, '')).join(' '), WORDS_LIMIT)
  if (!words) return null
  const rest = (text.slice(0, found.index) + text.slice(found.index + found[0].length)).replace(CONTEXT_TAIL, '').trim()
  return { kind: found[1], pattern: (found[2] || '').trim(), words, only: NO_BODY.test(rest) }
}

const marker = (repo, number) => `<!-- quarterly:${repo}#${number} -->`

/** The names in the file's own table of patterns, so an entry can only name one the review counts. */
function patternNames(text) {
  const start = text.indexOf('\n## Patterns')
  if (start === -1) return []
  const end = text.indexOf('\n## ', start + 1)
  return [...text.slice(start, end === -1 ? undefined : end).matchAll(/^\| ([^|\n]+?) \|/gm)]
    .map((row) => row[1].trim())
    .filter((name) => name !== 'Pattern' && !/^-+$/.test(name))
}

/**
 * The file with this issue's entry added, the file unchanged when it is already
 * there, or null when the file has no heading for it to go under.
 */
export function addEntry(text, { repo, number, title, url, kind, pattern, words, date }) {
  if (text.includes(marker(repo, number))) return text
  const heading = kind === 'went well' ? '## Going well' : '## Not going well'
  const at = text.search(new RegExp(`^${heading}[ \\t]*\\r?$`, 'm'))
  if (at === -1) return null
  // Something that went well goes at the end of its own section. A miss goes at
  // the end of the file, where every session puts one: the misses have long run
  // on past the heading that was once the last.
  const next = kind === 'went well' ? text.indexOf('\n## ', at + heading.length) : -1
  const end = next === -1 ? text.length : next + 1
  const named = patternNames(text).find((name) => name.toLowerCase() === String(pattern || '').toLowerCase())
  const lines = [
    `### ${repo.split('/').pop()}: ${oneLine(title, 160).replace(/^#+\s*/, '')} (added ${date})`,
    '',
    ...(kind === 'went well' ? [] : [named ? `Pattern: ${named}.` : 'Pattern: not named.', '']),
    `In Chase's words: "${words}".`,
    '',
    `- Said to the app's chat and filed as ${url}. The fixer wrote this entry from the report: it records what was said and does not judge the cause. ${marker(repo, number)}`,
    ...(kind === 'went well' ? [] : ['- Why: not looked into.']),
  ]
  const before = text.slice(0, end).replace(/\s*$/, '')
  const after = text.slice(end)
  return `${before}\n\n${lines.join('\n')}\n${after ? `\n${after}` : ''}`
}

/** The file with the fix named under this issue's entry. Unchanged when there is no entry, or it is named already. */
export function addFixed(text, { repo, number, url }) {
  const at = text.indexOf(marker(repo, number))
  if (at === -1) return text
  const lineEnd = text.indexOf('\n', at)
  const cut = lineEnd === -1 ? text.length : lineEnd
  if (text.slice(cut + 1).startsWith('- Fixed in ')) return text
  return `${text.slice(0, cut)}\n- Fixed in ${url}, written and merged by the fixer.${text.slice(cut)}`
}

function localDay(now = new Date()) {
  const two = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

/**
 * Write down what an issue says for the quarterly. Null when it says nothing;
 * otherwise the block, with `recorded` false when the file could not be written.
 */
export function noteQuarterly(issue, repo, file = QUARTERLY_FILE) {
  const note = parseQuarterly(issue.body)
  if (!note) return null
  try {
    const text = readFileSync(file, 'utf8')
    const next = addEntry(text, { repo, number: issue.number, title: issue.title, url: issue.html_url, date: localDay(), ...note })
    if (next === null) return { ...note, recorded: false }
    if (next !== text) writeFileSync(file, next)
    return { ...note, recorded: true }
  } catch {
    return { ...note, recorded: false }
  }
}

/** Name the merged fix under the entry. A file that cannot be written is not worth failing a fix over. */
export function noteQuarterlyFixed(repo, number, url, file = QUARTERLY_FILE) {
  try {
    const text = readFileSync(file, 'utf8')
    const next = addFixed(text, { repo, number, url })
    if (next !== text) writeFileSync(file, next)
  } catch {
    /* the entry stands without the line */
  }
}
