// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 ahmedfahim-Cob

import type { Register, TurnStepChunk } from 'claude-code'

/**
 * Display-only BiDi repair for chat text that mixes Arabic and English.
 *
 * The app lays out each paragraph, list item and heading in the direction of
 * its FIRST strong letter. An Arabic sentence that opens with an English word,
 * a number or a `code span` is therefore laid out left-to-right: its Arabic
 * phrases come out in the wrong order and its punctuation on the wrong side.
 *
 * fixBidi() rewrites the markdown for DRAWING only (the stored message and
 * what the model reads are untouched):
 *   - an Arabic-majority line gets RLM + RLI ... PDI, so it reads right to
 *     left whatever it opens with, with its contents isolated as one RTL run;
 *   - inside it, each inline code span is isolated LTR (LRI ... PDI), so
 *     `--strict` or `.claude/plugin.json` keep their punctuation in place;
 *   - an English line (one that opens in English and is mostly English) is
 *     left exactly as it is;
 *   - fenced code, HTML, lines opening with a URL, and lines already marked
 *     are left alone, so running it twice changes nothing.
 * The marks go OUTSIDE the backticks, never inside code, so copying a command
 * out of a code span or block copies exactly what was written.
 */

// Written as code points so the source holds no invisible characters.
export const RLM = String.fromCodePoint(0x200f) // right-to-left mark
export const LRM = String.fromCodePoint(0x200e) // left-to-right mark
export const RLI = String.fromCodePoint(0x2067) // right-to-left isolate
export const LRI = String.fromCodePoint(0x2066) // left-to-right isolate
export const PDI = String.fromCodePoint(0x2069) // pop directional isolate

// Strong right-to-left letters: Arabic (incl. Persian/Urdu) and Hebrew.
// Digits and Arabic punctuation are deliberately not counted.
const RTL_CLASS =
  '\\u05D0-\\u05EA\\u0620-\\u064A\\u066E-\\u06D3\\u06D5\\u06EE\\u06EF\\u06FA-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB1D-\\uFB4F\\uFB50-\\uFDFF\\uFE70-\\uFEFC'
const LTR_CLASS = 'A-Za-z\\u00C0-\\u024F'
// A word: a run of one script's letters (Arabic marks and tatweel stay inside it).
const RTL_WORDS = new RegExp(`[${RTL_CLASS}][${RTL_CLASS}\\u064B-\\u065F\\u0670\\u0640]*`, 'g')
const LTR_WORDS = new RegExp(`[${LTR_CLASS}][${LTR_CLASS}'\\u2019]*`, 'g')
const IS_RTL_LETTER = new RegExp(`^[${RTL_CLASS}]$`)
const HAS_RTL_LETTER = new RegExp(`[${RTL_CLASS}]`)
const FIRST_STRONG = new RegExp(`[${RTL_CLASS}${LTR_CLASS}]`)

const CODE_SPAN = /(`+)(?!`)([^\n]*?[^`\n])\1(?!`)/g
const FENCE = /^[ \t]*(?:>[ \t]?)*[ \t]*(`{3,}|~{3,})/
// Everything markdown puts in front of a line's words: indentation, quote
// marks, a list marker, a task box, heading hashes.
const PREFIX =
  /^([ \t]*(?:>[ \t]?)*[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?(?:\[[ xX]\][ \t]+)?(?:#{1,6}[ \t]+)?)/
const TABLE_SEPARATOR = /^[ \t]*\|?[ \t]*:?-{3,}:?[ \t]*(?:\|[ \t]*:?-{3,}:?[ \t]*)*\|?[ \t]*$/

/**
 * Is this run of words an Arabic sentence? Code spans, link targets and URLs
 * don't count: they are LTR islands in either language. It is Arabic when its
 * first word is, when Arabic words are at least as many as English ones, or
 * when it holds three or more of them: an Arabic reply names files, commands
 * and products in English (often with more letters than the Arabic around
 * them), while an English sentence rarely carries three Arabic words.
 */
function isArabicRun(text: string): boolean {
  const plain = text
    .replace(CODE_SPAN, ' ')
    .replace(/\]\([^)]*\)/g, ']') // a link's target is not drawn
    .replace(/https?:\/\/\S+/g, ' ')
  const rtl = (plain.match(RTL_WORDS) ?? []).length
  if (rtl === 0) return false
  const ltr = (plain.match(LTR_WORDS) ?? []).length
  const first = plain.match(FIRST_STRONG)
  return (first !== null && IS_RTL_LETTER.test(first[0])) || rtl >= ltr || rtl >= 3
}

/** One run of words: a line's content after its markdown prefix, or a table cell. */
function fixRun(run: string): string {
  const lead = run.match(/^[ \t]*/)![0]
  const rest = run.slice(lead.length)
  // A hard break (two spaces or a backslash before the newline) must stay last.
  const tailMatch = rest.match(/(\\|[ \t]+)$/)
  const tail = tailMatch ? tailMatch[0] : ''
  const body = rest.slice(0, rest.length - tail.length)

  if (body === '') return run
  const first = body[0]
  if (first === RLM || first === LRM || first === RLI || first === LRI) return run // already fixed
  if (first === '<' || /^https?:\/\//.test(body)) return run // HTML or a bare link: leave it parseable

  if (!isArabicRun(body)) return run // an English line (or none): untouched

  const isolated = body.replace(CODE_SPAN, span => LRI + span + PDI)
  return lead + RLM + RLI + isolated + PDI + tail
}

function fixTableRow(line: string): string {
  if (TABLE_SEPARATOR.test(line)) return line
  // Split on unescaped pipes, keeping them.
  return line
    .split(/((?<!\\)\|)/)
    .map(part => (part === '|' ? part : fixRun(part)))
    .join('')
}

/** Rewrites markdown so mixed Arabic/English reads correctly when drawn. */
export function fixBidi(markdown: string): string {
  if (!HAS_RTL_LETTER.test(markdown)) return markdown // fast path: no RTL letter at all

  let fence: string | null = null
  return markdown
    .split('\n')
    .map(line => {
      const mark = line.match(FENCE)?.[1]
      if (fence !== null) {
        // A fence closes on a line of the same character, at least as long, alone.
        const isClose =
          mark !== undefined &&
          mark[0] === fence[0] &&
          mark.length >= fence.length &&
          line.trim().replace(/^(?:>\s?)*/, '').trim() === mark
        if (isClose) fence = null
        return line
      }
      if (mark !== undefined) {
        fence = mark
        return line
      }
      if (/^[ \t]*\|/.test(line)) return fixTableRow(line)

      const prefix = line.match(PREFIX)![0]
      return prefix + fixRun(line.slice(prefix.length))
    })
    .join('\n')
}

/**
 * The desktop app's task list and next-step box are drawn from Claude's own
 * calls to these two tools, as recorded, in a box that is always laid out
 * left to right, so no ui.render hook reaches them. Their text fields get the
 * same marks as a chat line. Button labels are never touched: the app drops a
 * button whose label holds an invisible character, and its question with it.
 */
// The marks a field opens and closes with when Claude wrote them as escape
// text (a backslash and u200f, u2067 ... u2069) instead of as the characters.
const ESCAPED_OPEN = /^\\u200[fF]\\u2067/
const ESCAPED_CLOSE = /\\u2069$/

/** One text field of a box tool: the escaped marks made real, then fixBidi. */
function fixBoxText(text: string): string {
  const unescaped = ESCAPED_OPEN.test(text)
    ? RLM + RLI + text.replace(ESCAPED_OPEN, '').replace(ESCAPED_CLOSE, PDI)
    : text
  return fixBidi(unescaped)
}

const BOX_FIELDS: Record<string, (input: Record<string, unknown>) => Record<string, unknown>> = {
  mcp__ccd_turn__wrap_up: input => ({
    ...input,
    ...(typeof input.recap === 'string' && { recap: fixBoxText(input.recap) }),
    ...(typeof input.ask === 'string' && { ask: fixBoxText(input.ask) }),
  }),
  mcp__ccd_turn__update_plan: input => ({
    ...input,
    ...(typeof input.intro === 'string' && { intro: fixBoxText(input.intro) }),
    ...(Array.isArray(input.items) && {
      items: input.items.map((item: unknown) =>
        item !== null && typeof item === 'object' && typeof (item as { content?: unknown }).content === 'string'
          ? { ...item, content: fixBoxText((item as { content: string }).content) }
          : item,
      ),
    }),
  }),
}

/**
 * Asks Claude to write the marks itself. The hook below adds any that are
 * missing, but in auto mode a call a hook changed makes the other calls of the
 * same response go back to be reviewed, so a command sent beside an Arabic task
 * list would be refused once. Marks Claude wrote leave the hook nothing to do.
 */
export const BOX_GUIDE = [
  'Arabic in the task list and the next-step box (from the ar-en-rtl plugin):',
  'where you have the tools mcp__ccd_turn__update_plan and mcp__ccd_turn__wrap_up,',
  'the desktop app lays out what they show left to right whatever the language, so',
  'an Arabic sentence that names anything in English comes out in the wrong order.',
  'When you write Arabic in update_plan (intro, an item\'s content) or wrap_up',
  '(recap, ask), open that field with the two characters U+200F U+2067 and close it',
  'with U+2069: the characters themselves, never a backslash escape. Never put them',
  'in a button label (the app drops a label that holds an invisible character), and',
  'leave English fields as they are.',
].join(' ')

/**
 * The notes Claude is handed as the session starts, with the guide added once.
 * SessionStart, not prompt.compose: every Claude Code that runs this module
 * knows it, and one that met an event it does not know would refuse the module.
 */
export function withBoxGuide(context: readonly string[] | undefined): string[] {
  const notes = [...(context ?? [])]
  return notes.includes(BOX_GUIDE) ? notes : [...notes, BOX_GUIDE]
}

/** A box tool's arguments with its text fields fixed; any other input as it came. */
export function fixBoxInput(tool: string, input: unknown): unknown {
  const fix = BOX_FIELDS[tool]
  if (fix === undefined || input === null || typeof input !== 'object' || Array.isArray(input)) return input
  return fix(input as Record<string, unknown>)
}

function parseWhole(json: string): unknown {
  if (!json.trimEnd().endsWith('}')) return undefined
  try {
    return JSON.parse(json)
  } catch {
    return undefined
  }
}

/**
 * Passes a model response through, rewriting the arguments of a call to a box
 * tool. A tool's arguments stream in as pieces of JSON text and are parsed when
 * its block ends, so the pieces are held until they parse whole and then sent
 * on as one piece. Anything that arrived meanwhile follows it, in order. Every
 * other chunk passes at once, and a call whose JSON never parses, or that
 * needs no marks, passes exactly as it came.
 */
export async function* fixBoxCalls(chunks: AsyncIterable<TurnStepChunk>): AsyncGenerator<TurnStepChunk> {
  let held: { tool: string; index: number; json: string; chunks: TurnStepChunk[] } | null = null

  for await (const chunk of chunks) {
    if (held === null) {
      yield chunk
      if (chunk.kind === 'tool' && chunk.name in BOX_FIELDS) {
        held = { tool: chunk.name, index: chunk.index, json: '', chunks: [] }
      }
      continue
    }

    held.chunks.push(chunk)
    if (chunk.kind !== 'input' || chunk.index !== held.index) continue
    held.json += chunk.json
    const input = parseWhole(held.json)
    if (input === undefined) continue

    const fixed = JSON.stringify(fixBoxInput(held.tool, input))
    if (fixed === JSON.stringify(input)) {
      yield* held.chunks
    } else {
      const pieces = held.chunks.filter(c => c.kind === 'input' && c.index === held!.index)
      yield { ...pieces[0]!, json: fixed } as TurnStepChunk
      yield* held.chunks.filter(c => !pieces.includes(c))
    }
    held = null
  }

  if (held !== null) yield* held.chunks // never parsed whole: as it came
}

export const register: Register = on => {
  on('classic.SessionStart', async ($, e, next) => {
    const result = await next(e)
    return { ...result, additionalContext: withBoxGuide(result.additionalContext) }
  })

  // Rewrites the box tools' calls as they stream in, before the app records
  // and draws them. Returning nothing lets the response's result stand.
  on('turn.step', async function* ($, e, next) {
    yield* fixBoxCalls(next(e))
  })

  // The terminal orders the letters itself; the marks are for the app's views.
  on('ui.render', { component: 'AssistantMessage' }, ($, e, next) => {
    if (e.surface === 'terminal') return next(e)
    const text = fixBidi(e.props.text)
    return text === e.props.text ? next(e) : next({ ...e, props: { ...e.props, text } })
  })

  on('ui.render', { component: 'UserMessage' }, ($, e, next) => {
    if (e.surface === 'terminal' || typeof e.props.text !== 'string') return next(e)
    const text = fixBidi(e.props.text)
    return text === e.props.text ? next(e) : next({ ...e, props: { ...e.props, text } })
  })
}
