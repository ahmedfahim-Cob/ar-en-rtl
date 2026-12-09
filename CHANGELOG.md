# Changelog

All notable changes to this plugin are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the plugin uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- This changelog.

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

[Unreleased]: https://github.com/ahmedfahim-Cob/ar-en-rtl/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/ahmedfahim-Cob/ar-en-rtl/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/ahmedfahim-Cob/ar-en-rtl/releases/tag/v1.1.0
