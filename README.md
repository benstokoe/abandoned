# Abandoned

A museum of vibe-coded things their owners stopped pushing. Static Astro site reading committed JSON; evidence refreshed daily by GitHub Actions; deployed to GitHub Pages.

## Local preview

```bash
npm install
npm run dev      # http://localhost:4321/abandoned/
npm run build
npm run preview
```

## Styles

Tailwind CSS v4 via `@tailwindcss/vite` (`astro.config.mjs`). All tokens (colours, fonts, spacing, card shadow) live in the `@theme` block of `src/styles/global.css`; pages and components are styled with utilities, with shared class strings in `src/lib/ui.ts`. `DESIGN.md` documents the tokens and rules.

## Data

- `data/projects.json` — the curated list: `name`, `repo` (optional; GitHub `owner/name`), `url` (optional), `category` (`Browsers`, `Agents`, `Games`, `Tools`, `Sites`), `added`, `note`, plus optional source metadata (`maker`, `contributors`, `engine`, `languages`, `platforms`, `status`, `arcLike`, `released`, `updated`, `openSource`, `ai`, `bloat`, `bloatItems`). Entries without a GitHub repo are keyed by the slug of their name.
- `data/checks.json` — evidence snapshots written by the refresh job: last push (or the source list's last update for repo-less entries), archived flag, stars, live URL status + TLS expiry, last alive date, and daily history.
- `data/activity.json` — own default-branch commits in rolling day, week, month and year windows (upstream imports excluded; unseparable histories stored as null and shown as not measured).
- `data/review-<year>.json` — fixed calendar-year own-commit counts by repository and month for the year in review; collect a new year with `npm run review:collect -- --year=2027`.

Abandoned is derived from evidence at build time (archived OR no push or update in three months OR live URL down). It is never a human verdict.

## Refresh evidence

```bash
npm run refresh:dry   # fetch and print, write nothing
npm run refresh       # fetch and update data/checks.json
node scripts/refresh.mjs --dry-run --sample=3        # check a slice
node scripts/refresh.mjs --dry-run --only=cra,luma   # check named project keys
```

Set `GITHUB_TOKEN` to lift the GitHub API rate limit (the workflow uses the built-in token).

## GitHub setup

1. Settings → Pages → Source: **GitHub Actions**.
2. Settings → Actions → General → Workflow permissions: **Read and write permissions** (the refresh job commits snapshots with the built-in token).
3. Optional: schedule the refresh yourself with **Actions → Refresh evidence → Run workflow**.
4. The site defaults to `https://benstokoe.github.io/abandoned/`. Set repository variables `SITE_URL` and `BASE_PATH` (or edit `astro.config.mjs`) when a custom domain lands.

Submissions arrive through the issue form in `.github/ISSUE_TEMPLATE/submit-project.yml`. `submission.yml` validates the form, checks the repository exists, rejects duplicates and opens a pull request that adds the entry to `data/projects.json`; the curator reviews the pull request and merges it. See `docs/adr/0004-submission-workflow-opens-a-curator-pr.md`.
