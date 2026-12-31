import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const projectsPath = path.join(root, "data", "projects.json");
const yearArg = process.argv.find((a) => a.startsWith("--year="));
const year = Number(yearArg ? yearArg.split("=")[1] : new Date().getUTCFullYear());
if (!Number.isInteger(year) || year < 2008) {
  console.error("Usage: node scripts/year-review.mjs --year=2026");
  process.exit(1);
}
const token =
  process.env.GITHUB_TOKEN ||
  process.env.GH_TOKEN ||
  (() => {
    try {
      return execFileSync("gh", ["auth", "token"], { encoding: "utf8" }).trim();
    } catch {
      return "";
    }
  })();
if (!token) {
  console.error("Set GITHUB_TOKEN or sign in with gh first.");
  process.exit(1);
}

const outPath = path.join(root, "data", `review-${year}.json`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function monthWindows(y) {
  const windows = [];
  for (let m = 1; m <= 12; m++) {
    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 1) - 1000);
    windows.push({
      key: `${y}-${String(m).padStart(2, "0")}`,
      since: start.toISOString().replace(".000", ""),
      until: end.toISOString().replace(".000", ""),
    });
  }
  return windows;
}

const windows = monthWindows(year);

function buildQuery(owner, name) {
  const fields = windows
    .map(
      (w, i) =>
        `m${String(i + 1).padStart(2, "0")}: defaultBranchRef { target { ... on Commit { history(since: "${w.since}", until: "${w.until}", first: 1) { totalCount } } } }`,
    )
    .join("\n    ");
  return `query { repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { ${fields} } rateLimit { remaining resetAt } }`;
}

async function queryRepo(repo) {
  const [owner, name] = repo.split("/");
  if (!owner || !name) return { error: "invalid repo" };
  const query = buildQuery(owner, name);
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "User-Agent": "abandoned-year-review",
        },
        body: JSON.stringify({ query }),
      });
      if (res.status === 401 || res.status === 403) {
        if (res.status === 401) return { error: "github unauthorized" };
        const remaining = res.headers.get("x-ratelimit-remaining");
        if (remaining === "0") {
          const reset = Number(res.headers.get("x-ratelimit-reset") ?? 0) * 1000;
          const wait = Math.max(1000, reset - Date.now() + 1000);
          if (wait > 15 * 60 * 1000) return { error: "github rate limit reset too far" };
          await sleep(wait);
          continue;
        }
        await sleep(2000 * (attempt + 1));
        continue;
      }
      if (res.status >= 500) {
        await sleep(2000 * (attempt + 1));
        continue;
      }
      const payload = await res.json().catch(() => null);
      const rate = payload?.data?.rateLimit;
      if (rate && rate.remaining < 100) {
        const wait = Math.max(1000, new Date(rate.resetAt).getTime() - Date.now() + 1000);
        if (wait < 15 * 60 * 1000) await sleep(wait);
      }
      if (!payload) return { error: `empty response (${res.status})` };
      if (payload.errors?.length) {
        const notFound = payload.errors.some((e) => e.type === "NOT_FOUND" || /not found/i.test(e.message ?? ""));
        return { error: notFound ? "repository not found" : payload.errors[0].message ?? "graphql error" };
      }
      const repoData = payload.data?.repository;
      if (!repoData) return { error: "repository not found" };
      const months = windows.map((w, i) => {
        const alias = `m${String(i + 1).padStart(2, "0")}`;
        const count = repoData[alias]?.target?.history?.totalCount;
        return typeof count === "number" ? count : null;
      });
      if (months.every((v) => v === null)) return { error: "no default branch" };
      return { months: months.map((v) => v ?? 0) };
    } catch (err) {
      if (attempt === 3) return { error: err.message };
      await sleep(1500 * (attempt + 1));
    }
  }
  return { error: "unreachable" };
}

const projects = JSON.parse(fs.readFileSync(projectsPath, "utf8")).projects ?? [];
const repos = [...new Set(projects.filter((p) => typeof p.repo === "string" && p.repo.includes("/")).map((p) => p.repo))].sort();
const commits = {};
const unmeasured = {};
let cursor = 0;
const results = new Array(repos.length);
async function worker() {
  while (cursor < repos.length) {
    const index = cursor++;
    const repo = repos[index];
    results[index] = await queryRepo(repo);
    if (index % 20 === 0) console.log(`${index + 1}/${repos.length} ${repo}`);
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
repos.forEach((repo, i) => {
  const r = results[i];
  if (r.months) commits[repo] = { total: r.months.reduce((a, b) => a + b, 0), months: r.months };
  else unmeasured[repo] = r.error ?? "unmeasured";
});

const output = {
  year,
  collectedAt: new Date().toISOString(),
  since: `${year}-01-01T00:00:00Z`,
  until: `${year}-12-31T23:59:59Z`,
  source: "GitHub GraphQL default-branch commit history, calendar-month windows (UTC)",
  months: windows.map((w) => w.key),
  commits,
  unmeasured,
};
fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + "\n");
const total = Object.values(commits).reduce((sum, c) => sum + c.total, 0);
console.log(`Wrote ${outPath}: ${Object.keys(commits).length} repos measured, ${Object.keys(unmeasured).length} unmeasured, ${total} commits in ${year}`);
