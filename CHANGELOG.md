# Changelog

All notable changes to this plugin are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the plugin uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- README: the Install section names the current version and the Claude Code
  versions it was tested on, adds the one-command install, and has its own
  Update steps, including restarting open sessions.

## [1.2.0] - 2026-12-09

### Added

- **The task list and the next-step box** in the desktop app now read in the
  right order too. The app draws them from Claude's `update_plan` and
  `wrap_up` tool calls, in a box that is always left-to-right, so the
  direction marks go into those calls' text (the task list's heading and
  steps, the box's recap and question):
  - as a session starts, Claude is asked to write the marks itself
    (a `SessionStart` hook);
  - a `turn.step` hook adds any that are missing, and turns marks written as
    escape text at a field's ends into the real characters.

  Claude writing them is what keeps auto mode quiet: a call a hook changed
  sends the response's other calls back for review. Button labels are never
  touched: the app drops a button whose label holds an invisible character.
  The box stays left-aligned.
- Tests for it (`tests/boxcalls.test.mjs`).
- This changelog.

### Removed

- The known limit "the next-step box and the task list are not fixed".

## [1.1.1] - 2026-12-09

Licensing release. No functional changes.

### Added

- `LICENSE`: the GNU General Public License v3.0. The plugin is licensed
  `GPL-3.0-or-later`.
- Copyright notice in the README, an SPDX header on each code file, and
  `"license"` in `plugin.json`.

## [1.1.0] - 2026-12-09

First public release.

### Added

- **Display fix for mixed Arabic/English chat** (`hooks/register.ts`). Rewrites
  each reply, and each of your own messages, just before it is drawn, so every
  Arabic line (paragraph, list item, heading, quote, table cell) reads right to
  left whatever it opens with. Inline code inside it stays left to right, and
  English lines and code blocks are left as they are. It only adds invisible
  direction marks; the stored message is unchanged.
- Tests for the display fix (`tests/fixbidi.test.mjs`, run with `node --test`).
- `marketplace.json`, so the repository installs as its own marketplace.

### Known limits

- The terminal is skipped: it orders letters on its own.
- The next-step box and the task list are not drawn through the plugin hook, so
  they are not fixed.

## 1.0.0 - 2026-12-09

Never published: the writing skill alone, installed locally.

### Added

- The RTL writing rules (`SKILL.md`): direction on `<html lang dir>`, logical
  CSS and Tailwind properties, `<bdi>` and `dir="auto"` for mixed text, forced
  LTR for phones, emails, URLs and code, Arabic typography, and mirrored
  directional icons.

[Unreleased]: https://github.com/ahmedfahim-Cob/ar-en-rtl/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/ahmedfahim-Cob/ar-en-rtl/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/ahmedfahim-Cob/ar-en-rtl/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/ahmedfahim-Cob/ar-en-rtl/releases/tag/v1.1.0
