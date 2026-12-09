# ar-en-rtl — Claude Code plugin

Two halves, both for Arabic/English bilingual work.

## 1. Reading: mixed Arabic/English replies drawn in the right order

The Claude app lays out each paragraph, list item and heading in the direction
of its **first letter**. An Arabic sentence that opens with an English word, a
number or a code name (`SKILL.md`, "Claude", `marketplace.json`) is therefore
laid out left-to-right: its Arabic phrases come out in the wrong order, its
punctuation lands on the wrong side, and `--strict` shows as `strict--`.

The display fix (`hooks/register.ts`) rewrites each reply, and each of your own
messages, **for drawing only**, just before the app draws it:

- every Arabic line (paragraph, list item, heading, quote, table cell) is
  marked right-to-left, whatever it opens with;
- inline English code inside it is isolated left-to-right, so its punctuation
  stays in place;
- English lines and code blocks are left exactly as they are.

It adds invisible direction marks (RLM, RLI/LRI/PDI) and nothing else. The
stored message and what the model reads are unchanged, and the marks never go
inside a code span or block, so a command copied out of one is exactly what was
written. A line counts as Arabic when its first word is Arabic, when Arabic
words are at least as many as English ones, or when it has three or more Arabic
words (code, links and URLs not counted).

Where it works: the desktop app (and VS Code / mobile, which draw the same
way). The terminal orders letters itself, so the fix stays out of it.

**The task list and the next-step box** (desktop app) are a different case.
The app draws them from Claude's own calls to its `update_plan` and `wrap_up`
tools, in a box that is always laid out left-to-right, so no drawing hook
reaches them. So the marks go into those calls' text (the task list's heading
and steps, the box's recap and question) as Claude writes them, and here,
unlike in the chat, they are stored in the recorded call:

- as a session starts, Claude is asked to write the marks itself;
- a `turn.step` hook adds any that are missing, before the app records and
  draws the call.

Both, because in auto mode a call that a hook changed sends the other calls of
the same response back to be reviewed: a command sent beside an Arabic task
list would be refused once and sent again. Marks Claude wrote itself leave the
hook nothing to change. Two things stay as they are:

- **button labels**, never touched: the app drops a button whose label holds an
  invisible character, and the question with it;
- **alignment**: the marks put the words in the right order, but the box still
  sits on the left.

## 2. Writing: RTL rules for code Claude writes

The skill in [`SKILL.md`](SKILL.md): direction on `<html lang dir>`, logical
properties only (`margin-inline-start`, Tailwind `ms-*` / `pe-*` / `start-*` /
`text-start`), `<bdi>` around English inside Arabic, `dir="auto"` on inputs,
forced LTR for phones, emails, URLs, IBANs and code, paired Arabic/Latin fonts
with zero letter-spacing, mirrored directional icons. Claude loads it on its own
for UI, CSS/Tailwind, HTML or Arabic content; call it directly as
`/ar-en-rtl:ar-en-rtl`.

## Layout

```
ar-en-rtl/
├── .claude-plugin/
│   ├── plugin.json        # manifest ("skills": ["./"] — this folder is the skill)
│   └── marketplace.json   # lets this folder be added as a marketplace
├── hooks/
│   ├── hooks.json         # { "modules": ["./register.ts"] }
│   └── register.ts        # the display fix (fixBidi; ui.render, turn.step and SessionStart hooks)
├── tests/                 # run with: node --test
│   ├── fixbidi.test.mjs   # chat lines
│   └── boxcalls.test.mjs  # task list and next-step box
├── SKILL.md               # the writing rules
├── CHANGELOG.md           # what changed in each version
├── LICENSE                # GPL-3.0
└── README.md
```

What changed in each version is in [`CHANGELOG.md`](CHANGELOG.md).

## Install

The current version is **1.2.0**. It installs on Claude Code 2.1.281 and
later, and was tested live in the desktop app (Claude Code 2.1.337).

From GitHub:

```powershell
claude plugin marketplace add ahmedfahim-Cob/ar-en-rtl
claude plugin install ar-en-rtl@ar-en-rtl-marketplace
```

On a newer Claude Code whose `plugin install` has `--marketplace` (2.1.337
does, 2.1.281 doesn't), one command does both:

```powershell
claude plugin install ar-en-rtl --marketplace ahmedfahim-Cob/ar-en-rtl
```

Or from a local clone:

```powershell
claude plugin marketplace add <path to your clone>
claude plugin install ar-en-rtl@ar-en-rtl-marketplace
```

New sessions load it. A session that was already open keeps running without
it until you restart it. `claude plugin list` shows the version you have.

### Update

To move an earlier version (1.1.x or older) to the latest:

```powershell
claude plugin marketplace update ar-en-rtl-marketplace
claude plugin update ar-en-rtl@ar-en-rtl-marketplace
```

Then restart your open sessions: a running session keeps the version it started
with. 1.2.0 is the first version that fixes the task list and the next-step
box; [`CHANGELOG.md`](CHANGELOG.md) lists every change.

## Change it

Edit, then check (from this folder; Node 23.6+ reads the `.ts` directly):

```powershell
node --test
claude plugin validate .
```

Bump `version` in `.claude-plugin/plugin.json`, move the changes from
`[Unreleased]` in `CHANGELOG.md` under the new version, then update the
installed copy as in [Update](#update). A copy installed from a local clone
reads the clone's files, so it picks up the change without a push.

## License

Copyright (C) 2026 ahmedfahim-Cob

This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY
WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A
PARTICULAR PURPOSE. See the GNU General Public License for more details.

The full license text is in [`LICENSE`](LICENSE).
