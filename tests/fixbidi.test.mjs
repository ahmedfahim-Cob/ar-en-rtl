// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 ahmedfahim-Cob

// Tests for the display fix in hooks/register.ts.
// Run from the plugin folder with Node 23.6 or newer (it reads .ts directly):
//   node --test
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { fixBidi, RLM, LRM, RLI, LRI, PDI } = await import('../hooks/register.ts')

const MARKS = new RegExp(`[${[RLM, LRM, RLI, LRI, PDI].join('')}]`, 'g')
const strip = s => s.replace(MARKS, '')
const show = s =>
  s.replaceAll(RLM, '<RLM>').replaceAll(LRM, '<LRM>').replaceAll(RLI, '<RLI>').replaceAll(LRI, '<LRI>').replaceAll(PDI, '<PDI>')
const eq = (input, expected) => assert.equal(show(fixBidi(input)), show(expected))

test('Arabic line: marked RTL, code spans isolated LTR', () => {
  eq('ثبّت الإضافة بالأمر `claude plugin install` ثم تحقق منها بـ `--strict` قبل النشر.',
    `${RLM}${RLI}ثبّت الإضافة بالأمر ${LRI}\`claude plugin install\`${PDI} ثم تحقق منها بـ ${LRI}\`--strict\`${PDI} قبل النشر.${PDI}`)
})

test('Arabic line opening with a code span, an English word, a number', () => {
  eq('`SKILL.md` هو الملف الذي يحمل القواعد، وحجمه 2.3 KB تقريبًا.',
    `${RLM}${RLI}${LRI}\`SKILL.md\`${PDI} هو الملف الذي يحمل القواعد، وحجمه 2.3 KB تقريبًا.${PDI}`)
  eq('Claude يكتب الردود بالعربية، لكن الأسماء مثل PMO Portfolio تبقى بالإنجليزية.',
    `${RLM}${RLI}Claude يكتب الردود بالعربية، لكن الأسماء مثل PMO Portfolio تبقى بالإنجليزية.${PDI}`)
  eq('3 ملفات تغيّرت في هذا الإصدار: plugin.json و SKILL.md و README.md.',
    `${RLM}${RLI}3 ملفات تغيّرت في هذا الإصدار: plugin.json و SKILL.md و README.md.${PDI}`)
})

test('list items, numbered items, task boxes, headings and quotes keep their markers first', () => {
  eq('- `marketplace.json` يجعلها قابلة للتثبيت.', `- ${RLM}${RLI}${LRI}\`marketplace.json\`${PDI} يجعلها قابلة للتثبيت.${PDI}`)
  eq('  2. **Next** زر يشير إلى الأمام', `  2. ${RLM}${RLI}**Next** زر يشير إلى الأمام${PDI}`)
  eq('- [x] تم رفع الملف', `- [x] ${RLM}${RLI}تم رفع الملف${PDI}`)
  eq('## ملخص التغييرات', `## ${RLM}${RLI}ملخص التغييرات${PDI}`)
  eq('> ملاحظة: هذا مهم', `> ${RLM}${RLI}ملاحظة: هذا مهم${PDI}`)
})

test('English lines stay exactly as they are', () => {
  eq('Run the tests before you push.', 'Run the tests before you push.')
  eq('The word عربي means Arabic in this sentence.', 'The word عربي means Arabic in this sentence.')
})

test('an Arabic sentence full of English commands and names still reads as Arabic', () => {
  eq('Next: الخطوة التالية هي تشغيل npm run build ثم docker compose up',
    `${RLM}${RLI}Next: الخطوة التالية هي تشغيل npm run build ثم docker compose up${PDI}`)
  eq('PMO Portfolio: نظام لإدارة المشاريع', `${RLM}${RLI}PMO Portfolio: نظام لإدارة المشاريع${PDI}`)
})

test('fenced code is never touched, at any indentation', () => {
  const md = 'مثال:\n```bash\n# تعليق بالعربية\nclaude plugin validate .\n```\n- خطوة:\n  ```\n  echo مرحبا\n  ```\nانتهى.'
  const out = fixBidi(md).split('\n')
  assert.equal(out[1], '```bash')
  assert.equal(out[2], '# تعليق بالعربية')
  assert.equal(out[3], 'claude plugin validate .')
  assert.equal(out[7], '  echo مرحبا')
  assert.ok(out[0].startsWith(RLM) && out[9].startsWith(RLM))
})

test('table rows: Arabic cells marked, separator row untouched', () => {
  eq('| الملف | الوصف |', `| ${RLM}${RLI}الملف${PDI} | ${RLM}${RLI}الوصف${PDI} |`)
  eq('|---|:---:|', '|---|:---:|')
  eq('| `plugin.json` | يصف الإضافة |', `| \`plugin.json\` | ${RLM}${RLI}يصف الإضافة${PDI} |`)
})

test('hard line breaks stay at the end of the line', () => {
  eq('سطر أول  ', `${RLM}${RLI}سطر أول${PDI}  `)
  eq('سطر أول\\', `${RLM}${RLI}سطر أول${PDI}\\`)
})

test('lines opening with a link or HTML are left parseable', () => {
  eq('https://example.com هو الرابط', 'https://example.com هو الرابط')
  eq('<br> نص', '<br> نص')
})

test('text with no right-to-left script comes back as the same string', () => {
  const s = '# Title\n\n- one `two`\n\n```\ncode\n```'
  assert.equal(fixBidi(s), s)
})

const SAMPLES = [
  'ثبّت الإضافة بالأمر `claude plugin install` ثم تحقق منها.',
  '`SKILL.md` هو الملف.\n\n- `a` ب\n- **Next** زر\n\n| أ | b |\n|---|---|\n| `c` | د |',
  '## عنوان\n\n```js\nconst x = "عربي"\n```\n\nEnglish line.\nعربي first then mostly English words here.',
  'سطر  \nسطر\\\n> اقتباس `x`',
]

test('removing the marks gives back the input exactly (no word or command changed)', () => {
  for (const s of SAMPLES) assert.equal(strip(fixBidi(s)), s)
})

test('running it twice changes nothing', () => {
  for (const s of SAMPLES) assert.equal(fixBidi(fixBidi(s)), fixBidi(s))
})

test('no mark is ever placed inside a code span', () => {
  for (const s of SAMPLES) {
    for (const m of fixBidi(s).matchAll(/`+[^`]*`+/g)) assert.equal(strip(m[0]), m[0], `marks inside ${m[0]}`)
  }
})
