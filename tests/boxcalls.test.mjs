// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 ahmedfahim-Cob

// Tests for the task list / next-step box fix in hooks/register.ts.
// Run from the repository root with: node --test

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fixBoxInput, fixBoxCalls, fixBidi, withBoxGuide, BOX_GUIDE, RLM, RLI, PDI, LRI, LRM } from '../hooks/register.ts'

const WRAP_UP = 'mcp__ccd_turn__wrap_up'
const PLAN = 'mcp__ccd_turn__update_plan'
const AR = 'هرجّع الإصلاح على dev وأجرّبه، وبعدين أرفعه على main.'
const MARKS = new RegExp(`[${RLM}${RLI}${PDI}${LRI}${LRM}]`, 'g')
const strip = s => s.replace(MARKS, '')

async function* from(chunks) {
  for (const c of chunks) yield c
}
async function collect(stream) {
  const out = []
  for await (const c of stream) out.push(c)
  return out
}
/** A tool call as the engine streams it: the tool chunk, its JSON in pieces, the block end. */
function call(index, name, input, pieceSize = 7) {
  const json = JSON.stringify(input)
  const chunks = [{ kind: 'tool', index, id: `toolu_${index}`, name, ref: 100 + index }]
  for (let i = 0; i < json.length; i += pieceSize) {
    chunks.push({ kind: 'input', index, json: json.slice(i, i + pieceSize), ref: 1000 + index * 100 + i })
  }
  chunks.push({ kind: 'engine', ref: 200 + index }) // the block's end
  return chunks
}
function inputOf(chunks, index) {
  return JSON.parse(chunks.filter(c => c.kind === 'input' && c.index === index).map(c => c.json).join(''))
}

test('wrap_up: the recap and the question get marks, button labels never do', () => {
  const input = { recap: AR, ask: 'أرفعه على main؟', actions: [{ label: 'نعم ارفعه' }, { action: 'verify' }], blocked: true }
  const out = fixBoxInput(WRAP_UP, input)
  assert.equal(out.recap, fixBidi(AR))
  assert.ok(out.recap.startsWith(RLM + RLI) && out.recap.endsWith(PDI))
  assert.ok(out.ask.startsWith(RLM + RLI))
  assert.deepEqual(out.actions, input.actions)
  assert.equal(out.blocked, true)
  assert.equal(strip(out.recap), AR)
})

test('wrap_up: an English recap is left exactly as it is', () => {
  const input = { recap: 'Tagged v1.2.0 and pushed it to main.' }
  assert.deepEqual(fixBoxInput(WRAP_UP, input), input)
})

test('update_plan: the intro and each step get marks, the rest is kept', () => {
  const input = {
    intro: AR,
    items: [
      { content: 'أراجع الكود في register.ts', status: 'completed' },
      { content: 'Run the tests', status: 'in_progress', session: 'side-1' },
      'not an object',
    ],
    scope: 'continuation',
  }
  const out = fixBoxInput(PLAN, input)
  assert.equal(out.intro, fixBidi(AR))
  assert.ok(out.items[0].content.startsWith(RLM + RLI))
  assert.equal(out.items[0].status, 'completed')
  assert.deepEqual(out.items[1], input.items[1])
  assert.equal(out.items[2], 'not an object')
  assert.equal(out.scope, 'continuation')
})

test('any other tool is passed through as the same object', () => {
  const input = { command: `echo "${AR}"` }
  assert.equal(fixBoxInput('Bash', input), input)
  assert.equal(fixBoxInput(WRAP_UP, null), null)
})

test('stream: a box call split mid-word becomes one fixed piece, in place', async () => {
  const before = [{ kind: 'text', index: 0, text: 'خلصت.' }]
  const box = call(1, WRAP_UP, { recap: AR, actions: [{ label: 'تمام' }] }, 5)
  const after = [{ kind: 'stop', stopReason: 'tool_use', usage: null }]
  const out = await collect(fixBoxCalls(from([...before, ...box, ...after])))

  const inputs = out.filter(c => c.kind === 'input')
  assert.equal(inputs.length, 1)
  assert.equal(inputs[0].ref, box[1].ref, 'keeps the first piece’s handle')
  assert.deepEqual(inputOf(out, 1), fixBoxInput(WRAP_UP, inputOf(box, 1)))
  assert.deepEqual(
    out.map(c => c.kind),
    ['text', 'tool', 'input', 'engine', 'stop'],
  )
})

test('stream: a chunk that arrives mid-call follows the fixed piece, in order', async () => {
  const box = call(0, PLAN, { intro: AR, items: [] }, 9)
  const ping = { kind: 'engine', ref: 999 }
  const withPing = [...box.slice(0, 3), ping, ...box.slice(3)]
  const out = await collect(fixBoxCalls(from(withPing)))
  assert.deepEqual(out.map(c => c.ref ?? c.kind), [100, box[1].ref, 999, 200])
  assert.equal(inputOf(out, 0).intro, fixBidi(AR))
})

test('stream: a call that needs no marks passes exactly as it came', async () => {
  const box = call(0, WRAP_UP, { recap: 'All tests pass.' })
  const out = await collect(fixBoxCalls(from(box)))
  assert.deepEqual(out, box)
  out.forEach((c, i) => assert.equal(c, box[i]))
})

test('stream: other tools pass at once and untouched, Arabic or not', async () => {
  const bash = call(0, 'Bash', { command: `echo "${AR}"` })
  const out = await collect(fixBoxCalls(from(bash)))
  out.forEach((c, i) => assert.equal(c, bash[i]))
})

test('stream: JSON that never parses is passed on as it came', async () => {
  const broken = [
    { kind: 'tool', index: 0, id: 'toolu_0', name: WRAP_UP, ref: 1 },
    { kind: 'input', index: 0, json: `{"recap": "${AR}`, ref: 2 },
    { kind: 'engine', ref: 3 },
  ]
  const out = await collect(fixBoxCalls(from(broken)))
  out.forEach((c, i) => assert.equal(c, broken[i]))
})

test('stream: two box calls in one response are both fixed', async () => {
  const stream = [...call(0, PLAN, { intro: AR }), ...call(1, WRAP_UP, { recap: AR })]
  const out = await collect(fixBoxCalls(from(stream)))
  assert.equal(inputOf(out, 0).intro, fixBidi(AR))
  assert.equal(inputOf(out, 1).recap, fixBidi(AR))
})

test('stream: a call Claude already marked passes exactly as it came', async () => {
  // What keeps auto mode quiet: no change, so the response's other calls stay reviewed.
  const box = call(0, WRAP_UP, { recap: RLM + RLI + AR + PDI, ask: RLM + RLI + 'أكمّل؟' + PDI })
  const out = await collect(fixBoxCalls(from(box)))
  out.forEach((c, i) => assert.equal(c, box[i]))
})

test('marks written as escape text at a field’s ends become the real marks', () => {
  const escaped = '\\u200f\\u2067' + AR + '\\u2069'
  assert.equal(fixBoxInput(WRAP_UP, { recap: escaped }).recap, RLM + RLI + AR + PDI)
  assert.equal(fixBoxInput(PLAN, { intro: '\\u200F\\u2067' + AR }).intro, RLM + RLI + AR)
})

test('escape text anywhere else is left as written', () => {
  const recap = 'The hook writes \\u200f\\u2067 before an Arabic field.'
  assert.equal(fixBoxInput(WRAP_UP, { recap }).recap, recap)
})

test('guide: handed to Claude at session start, once, after any other notes', () => {
  assert.deepEqual(withBoxGuide(undefined), [BOX_GUIDE])
  assert.deepEqual(withBoxGuide(['other plugin note']), ['other plugin note', BOX_GUIDE])
  assert.deepEqual(withBoxGuide(['x', BOX_GUIDE]), ['x', BOX_GUIDE], 'a second copy adds nothing')
  assert.ok(BOX_GUIDE.includes(WRAP_UP) && BOX_GUIDE.includes(PLAN))
  assert.ok(!/[^\x00-\x7F]/.test(BOX_GUIDE), 'the guide names the marks, it does not hold them')
})

test('stream: running it twice changes nothing more', async () => {
  const stream = call(0, WRAP_UP, { recap: AR, ask: 'أكمّل؟', actions: [{ label: 'أيوه' }] })
  const once = await collect(fixBoxCalls(from(stream)))
  const twice = await collect(fixBoxCalls(from(once)))
  assert.deepEqual(inputOf(twice, 0), inputOf(once, 0))
})
