# PRODUCT

## What this is

Abandoned is a museum of vibe-coded things whose owners stopped pushing. It is evidence-first: nothing is called dead by opinion; every entry shows the evidence and its derived status.

## Surfaces

- **The collection** (`/`) — hero with the abandoned count, search, category, status and freshness filters, sort, and the list of projects. Each card shows time since last push, last version, age and stars, plus a maker/engine/platform/Arc-like line when recorded.
- **Method** (`/method/`) — the three abandonment signals, the evidence fields, the statuses and the freshness bands.
- **Project detail** (`/projects/<slug>/`) — derived status and its signals (including a Revived note), freshness band, maker and build facts from byearc where present, evidence grid (last commit, Wayback first/last captures, live checks), and the daily check history.
- **Year in review** (`/review/<year>/`, e.g. `/review/2026/`) — calendar-year totals for the collection: own commits by month, busiest projects, projects that started in the year and most starred newcomers, projects that went quiet and the longest silent. Commit counts are collected from GitHub per calendar month into a fixed `data/review-<year>.json` and are not refreshed daily; repo-less projects, GitHub forks and mixed pre-creation histories are not measured for commits, and star figures are latest totals, never in-year growth.
- **Leaderboard** (`/leaderboard/`) — projects ranked by own commits in a rolling day, week, month or year window (default week), with contributors, stars, last push and freshness alongside. Repo-less projects, GitHub forks and mixed pre-creation histories are excluded from commit stats and shown unranked as not measured.

## Truths that do not change

- Static Astro site reading committed JSON (`data/projects.json`, `data/checks.json`, `data/activity.json`). No backend, no new data sources.
- Categories: Browsers, Agents, Games, Tools, Sites. Status: Abandoned / Still pushing / Unobserved. Sort: Abandoned first / Freshest first / Oldest first.
- **Abandoned** is derived from evidence: a repository archived, no activity older than the **Abandonment window** (1 week, 2 weeks, 1 month, 3 months, 6 months by default, or 1 year), or a live URL that stopped answering. Archived and down-site signals apply regardless of the window. The collection re-derives status, badges, tally and filters client-side for the chosen window; detail pages, feeds, OG cards, stats and leaderboard stay on the default 6 months. **Unobserved** means no evidence has been recorded yet.
- **Freshness** is derived at build time from last activity (last push, or last update): Very fresh ≤ 7 days, Fresh ≤ 30 days, Getting on ≤ 90 days, Cooling ≤ 180 days, Stale > 180 days, Unobserved = no evidence. Freshness bands are fixed; the default 6-month abandonment signal begins where Stale begins, and the setting moves the stale signal without changing the bands. Abandoned can also hold while fresher, if archived or the live URL is down.
- The Status filter and the Freshness filter are independent, combinable single-select facets (category × status × freshness × search); each has its own URL query key (`status`, `freshness`). They are separate rows rather than one merged list because the two readings answer different questions and users combine them.
- The default view leads with the freshest projects first (most recently active); the Collection links and filters live in the URL query (`q`, `category`, `status`, `freshness`, `sort`, `abandoned`); the abandonment threshold defaults to 6 months (`6m`, omitted from the URL) and is persisted in localStorage; the leaderboard's window lives in `window` (default `week`, omitted from the URL).
- Vocabulary is fixed in `GLOSSARY.md`; decisions in `docs/adr/`.
