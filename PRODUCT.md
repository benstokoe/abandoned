# PRODUCT

## What this is

Abandoned is a museum of vibe-coded things whose owners stopped pushing. It is evidence-first: nothing is called dead by opinion; every entry shows the evidence and its derived status.

## Surfaces

- **The collection** (`/`) — hero with the abandoned count, search, category and status filters, sort, and the list of projects. A Method section below the list defines the signals, the evidence fields, and the statuses.
- **Project detail** (`/projects/<slug>/`) — derived status and its signals, evidence grid, and the daily check history.

## Truths that do not change

- Static Astro site reading committed JSON (`data/projects.json`, `data/checks.json`). No backend, no new data sources.
- Categories: Browsers, Agents, Games, Tools, Sites. Status: Abandoned / Still pushing / Unobserved. Sort: Abandoned first / Freshest first / Oldest first.
- **Abandoned** is derived at build time: a repository archived, no push (or last update) in six months, or a live URL that stopped answering. **Unobserved** means no evidence has been recorded yet.
- The default view leads with the freshest projects first (most recently active); the Collection links and filters live in the URL query (`q`, `category`, `status`, `sort`).
- Vocabulary is fixed in `GLOSSARY.md`; decisions in `docs/adr/`.
