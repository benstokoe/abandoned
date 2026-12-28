# DESIGN

An archive ledger: warm paper stock, ink typography, and mono spec labels. The evidence leads and the chrome recedes.

## Tokens (`src/layouts/Base.astro`)

| Token | Value | Use |
|---|---|---|
| `--paper` | `#f4f1e9` | page ground |
| `--paper-raised` | `#fbf9f4` | cards, inputs, table bodies |
| `--ink` | `#1d1c18` | body, active chips, titles |
| `--ink-soft` | `#4c483f` | secondary prose |
| `--ink-faint` | `#6b6558` | labels, nav, footer — ≥4.5:1 on both papers |
| `--rule` | `#d8d2c4` | hairlines and borders |
| `--accent` | `#7a2e2e` | abandoned status, focus ring, links in prose |
| `--moss` | `#3f5a3a` | still pushing status |
| `--amber` | `#8a5a1c` | unobserved status |

Serif (`--serif`) is for display and project names; sans (`--sans`) for prose; mono (`--mono`) for data, labels and controls.

## Rules

- Functional text never drops below **12px** (`0.75rem`): badges, chips, eyebrows, `dt`/`th` labels, table headers. Tracked caps carry the mono-label voice, not small type.
- Focus is always visible: a 2px `--accent` ring on `:focus-visible`; the skip link appears on focus.
- Cards lead with four facts only — last push, last version, out for, stars — in a fixed four-column strip (two columns on phones). The rest of the evidence lives on the detail page.
- Chips and links are at least 44px tall on phones; on the list, the project title link stretches over the whole card.
- Controls name their action, active states use ink on paper (never inverted on hover), and the list reports `Showing N of M entries`.
- Hover may lift a card 1px; motion is short (120–140ms) and there are no decorative animations.
- On phones the header is two rows (wordmark, then nav), the detail history stacks as key/value rows, and the method section collapses to one column.
