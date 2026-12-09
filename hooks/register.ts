// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 ahmedfahim-Cob

import type { Register } from 'claude-code'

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

export const register: Register = on => {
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
