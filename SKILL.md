---
name: ar-en-rtl
description: Build, style, and fix Arabic/English (AR/EN) bilingual interfaces, documents, and code with proper Right-to-Left (RTL) layout and bidirectional (BiDi) text handling. Trigger whenever creating UI components, CSS/Tailwind, HTML, or bilingual AR/EN content. Also use when the user mentions RTL, Arabic, عربي / العربية, dir="rtl", BiDi, mixed Arabic-English text, or mirroring a layout.
---

# Arabic / English Bilingual RTL Rules

Apply these standards whenever writing or reviewing code, layouts, or bilingual AR/EN content:

## 1. Document & Layout Direction
- **HTML Root:** Control direction via `<html lang="ar" dir="rtl">` or `<html lang="en" dir="ltr">`. Never rely solely on CSS `direction: rtl`.
- **Logical Properties Only:** Never use physical `left` or `right` properties (`margin-left`, `padding-right`, `text-align: left`, `left-0`). Always use logical equivalents:
  - **CSS:** `margin-inline-start`, `margin-inline-end`, `padding-inline-start`, `padding-inline-end`, `inset-inline-start`, `text-align: start`.
  - **Tailwind CSS:** `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`, and `rtl:` / `ltr:` variants.

## 2. Mixed AR/EN Bidirectional (BiDi) Text
- **Isolate Inline English:** Wrap English technical terms, brand names, code tokens, or numbers inside Arabic sentences with `<bdi>` or `<span dir="ltr" lang="en">` so punctuation and word order do not scramble.
- **User Inputs:** Add `dir="auto"` to `<input>` and `<textarea>` elements so alignment adapts dynamically to user input.
- **Strict LTR Data:** Force `dir="ltr"` on phone numbers, emails, URLs, IBANs, and code blocks even inside an RTL layout.

## 3. Arabic Typography & Spacing
- **Paired Fonts:** Pair matching Arabic and Latin fonts (e.g., *IBM Plex Sans Arabic* + *IBM Plex Sans*, or *Cairo* / *Tajawal* + *Inter*).
- **Zero Letter Spacing:** Always set `letter-spacing: 0` (`tracking-normal`) for Arabic text—letter-spacing breaks connected Arabic script.
- **Line Height:** Use `line-height: 1.6` to `1.8` for Arabic paragraphs.

## 4. Icons & Animations
- **Mirror Directional Icons:** Flip arrows, chevrons, back/next buttons, and sidebar toggles in RTL (`rtl:rotate-180` or `rtl:-scale-x-100`).
- **Keep Universal Icons Fixed:** Do not flip checkmarks, clocks, play/pause buttons, search icons, or brand logos.
