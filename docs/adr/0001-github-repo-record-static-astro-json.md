# GitHub repo as the record; static Astro site reading committed JSON

The listed unit is a GitHub repo, so the record for each **Project** is a GitHub repo (URL, stars, last push, archived flag) and the site is a static Astro build that reads committed JSON. A daily GitHub Actions workflow calls the GitHub API and HTTP checks, then commits a refreshed history snapshot. No database and no server: git holds the source of truth, history comes free, and hosting stays static.
