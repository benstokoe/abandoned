# DESIGN

An archive ledger: warm paper stock, ink typography, and mono spec labels. The evidence leads and the chrome recedes.

## Tokens (Tailwind v4 theme in `src/styles/global.css`)

The site is styled with Tailwind CSS v4 utilities, compiled by `@tailwindcss/vite` from one global stylesheet (`src/styles/global.css`). The tokens below are declared in its `@theme` block, so they are both CSS custom properties and Tailwind theme values: `bg-paper`, `bg-paper-raised`, `text-ink`, `text-ink-soft`, `text-ink-faint`, `border-rule`, `text-accent`, `text-moss`, `text-amber`, `font-serif`, `font-sans`, `font-mono`, `font-wordmark` and `shadow-lift`. Spacing uses Tailwind's 4px scale (`--spacing: 0.25rem`), matching the old `--space-*` steps. Shared component class strings live in `src/lib/ui.ts` so pages stay on utilities plus tokens.

Colours are declared once with `light-dark(light, dark)` and resolved by `color-scheme`, so the theme follows `prefers-color-scheme` by default with no flash. The toggle in the header (System / Light / Dark) sets `data-theme` on `<html>`, persists the choice in `localStorage` under `theme`, and is applied by an inline head script before first paint.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--color-paper` | `#f4f1e9` | `#15130f` | page ground — warm near-black at night |
| `--color-paper-raised` | `#fbf9f4` | `#1e1b16` | cards, inputs, table bodies |
| `--color-ink` | `#1d1c18` | `#ece7db` | body, active chips, titles |
| `--color-ink-soft` | `#4c483f` | `#c4bcab` | secondary prose |
| `--color-ink-faint` | `#6b6558` | `#9c9484` | labels, nav, footer — ≥4.5:1 on both papers |
| `--color-rule` | `#d8d2c4` | `#3a3429` | hairlines and borders |
| `--color-accent` | `#7a2e2e` | `#e08e80` | abandoned status, stale freshness, focus ring, links in prose |
| `--color-accent-soft` | `#9a4a44` | `#d98272` | reserved accent tint |
| `--color-moss` | `#3f5a3a` | `#93b98a` | still pushing status, very fresh and fresh bands |
| `--color-amber` | `#8a5a1c` | `#d9a35c` | unobserved status, cooling band |
| `--color-ink-soft` | `#4c483f` | `#c4bcab` | getting on band |
| `--color-glow` | white 60% | warm white 5% | top-of-page radial wash |
| `--shadow-lift` | ink 45% | black 75% | card hover lift |

Dark contrast on both dark papers: ink 13.9:1+, ink-soft 9.1:1+, ink-faint 5.7:1+, accent 6.8:1+, moss 7.8:1+, amber 7.6:1+. `theme-color` swaps to `#15130f` in dark, the favicon follows `prefers-color-scheme`, and the header toggle is a labelled 44px-tall select on phones. Without JS the toggle is hidden and the system preference still applies.

Freshness badges follow the status badge treatment (mono, tracked caps, pill, dot): `--color-moss` for Very fresh and Fresh (`--color-moss` at 8% tint behind Very fresh), `--color-ink-soft` for Getting on, `--color-amber` for Cooling, `--color-accent` for Stale, `--color-ink-faint` for Unobserved. Adoption badges share the treatment: `--color-amber` with an 8% tint for Adopt me / Looking for a maintainer (short label "Adopt me" on cards, full label on the detail page), `--color-moss` with an 8% tint for Adopted.

Serif (`font-serif`) is for display and project names; sans (`font-sans`) for prose; mono (`font-mono`) for data, labels and controls. The header "Abandoned?" wordmark alone uses a self-hosted Staatliches subset including the question mark (OFL, `src/assets/fonts/staatliches-wordmark.woff2`); everything else keeps `font-serif`.

## Rules

- Functional text never drops below **12px** (`0.75rem`): badges, chips, eyebrows, `dt`/`th` labels, table headers. Tracked caps carry the mono-label voice, not small type.
- Focus is always visible: a 2px `--color-accent` ring on `:focus-visible`; the skip link appears on focus.
- Cards lead with four facts only — last push (time since push prominent, exact date beneath), last version, out for, stars — in a fixed four-column strip (two columns on phones). A quiet mono line under the note carries maker, engine, language, platform and Arc-like percentage when recorded. The rest of the evidence lives on the detail page.
- The detail page has a **Maker & build** section for byearc extras (maker and contributors, engine, language, platform, first release age, Arc-like, open source, AI, telemetry, bloat); empty fields are hidden. Evidence adds last commit and Wayback first/last capture dates, and a Revived badge and note appear when history records a stale-then-pushed project.
- Status and Freshness badges sit together on cards, detail headers and leaderboard rows; on phones the pair wraps before the title. The adoption badge sits after them and wraps with them.
- The detail page's "Still alive — update this" link is a mono uppercase 12px link in the save row, opening the prefilled GitHub issue form in a new tab, with a 44px target on phones; a recorded adoption note sits beneath it in mono with an accent source link.
- The leaderboard is a ledger table (rank, project, commits, freshness, contributors, stars, last push); on phones at ≤720px it stacks into key/value cards like the detail history.
- Chips and links are at least 44px tall on phones; on the list, the project title link stretches over the whole card.
- Controls name their action, active states use ink on paper (never inverted on hover), and the list reports `Showing N of M entries`.
- The year in review page (`/review/<year>/`) keeps the archive ledger: a four-figure headline band, one shared-scale monthly bar chart, and ledger tables that stack into key/value cards on phones. The year is fixed in its `data/review-<year>.json`, so adding 2027 adds a page and an OG card without a rewrite; the OG card shares the project card frame.
<<<<<<< HEAD
- The timeline page (`/timeline/`) is a vertical ledger rail: a sticky serif year marker sits beside the months, months carry a sticky heading with quiet, revived and started counts, and each month lists its events as hairline rows that link to the detail page. Quiet months mark the rail in `--color-accent`, revived in `--color-moss`; started events sit in a compact two-column list on desktop. A mono category chip row filters the months client-side and reports `Showing N of M events`; no empty month is drawn.
=======
- The compare page (`/compare/`) is a two-selector picker (native selects grouped by category, 44px tall, with a Swap control between them) over a three-column ledger table: field, Project A, Project B. Project names head the two value columns as links back to their detail pages. A differing row keeps the same table surface, carries a small `--color-accent` dot before its mono field label and a 3.5% accent tint in its two value cells; “—” marks fields with nothing recorded. Status and freshness reuse the badge treatments. On phones the picker stacks, the table keeps its three columns, and the field column widens to 31% so labels wrap between words rather than inside them.
>>>>>>> 2c5e03f (feat: compare two projects side by side)
- The method page is its own direct route (`/method/`): mono-label section headings over serif display and key/value term lists; the header marks Method active with `aria-current="page"`.
- The save control is an outlined bookmark: 36px on desktop and a 44px target on phones, filled in `--color-accent` with an accent tint when `aria-pressed="true"`; on cards it sits above the stretched title link (`z-index: 2`) so tapping it never navigates. The header's Saved link carries a count only when above zero, and the collection's Saved chip sits next to Filters with the current count.
- The collection shows search and a quiet `Filters` disclosure (with an active-count badge) by default; status and freshness, plus Adopt me when any project is up for adoption, live in one mutually exclusive Show facet inside it, and every filter stays addressable through `?q`, `?category`, `?status`, `?freshness`, `?adopt`, `?sort`.
- Hover may lift a card 1px; pointer hover styles are limited to `(hover: hover) and (pointer: fine)` so taps do not stick. Press gives a 0.96 scale with a static tint fallback under reduced motion.
- Motion is short (120–140ms). The filters panel and the phone nav open from their trigger with a 180ms ease-out fade-and-scale and close immediately; switching theme suppresses transitions so every surface changes at once. Copy labels share one grid cell so the button width holds when it reports Copied.
- The header is one row on wide screens (wordmark, theme select, nav); at tablet and medium widths it becomes two rows — wordmark left, theme select right, nav beneath with even spacing — and never overflows. On phones the header is one row — wordmark, theme select and a 44px menu button (hamburger) — with the nav in a paper panel that opens and closes on tap, Esc, or an outside tap; links are 44px tall and the panel stays open without JS. The detail history stacks as key/value rows, and the method page collapses to one column.
- Collections keep the archive ledger: `/collections/` is a ruled list of collection rows (ordinal, title, count, description, a preview of entry names, the rule as a quiet mono line) with the title link stretched over the row; `/collections/<slug>/` repeats the hero, prints count, rule, sort order and refresh date in the mono note, renders the shared project cards, and closes with an Other collections ledger. An empty collection shows a dashed paper empty state rather than disappearing. The home hero carries a quiet Collections link under the tally note and stats keeps a Collections panel; the primary nav is unchanged.
