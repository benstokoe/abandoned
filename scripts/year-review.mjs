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
const graphHeaders = {
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
  "User-Agent": "abandoned-year-review",
};
const restHeaders = {
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "User-Agent": "abandoned-year-review",
  "X-GitHub-Api-Version": "2022-11-28",
};

// Repos reviewed by hand where the author sample alone misjudges pre-creation history.
const OWN_HISTORY_OVERRIDES = new Set([
  "PrefectHQ/fastmcp",
  "Twigpine/openclaude",
  "Undermove/meridian-browser",
  "get-bb/bb",
  "manaflow-ai/cmux",
  "amadoubaui/orbe",
  "nook-browser/Nook",
  "anomalyco/opencode",
]);
const IMPORTED_HISTORY_OVERRIDES = new Set([
  "Dweep4269/sideraven",
  "amsultan2010/radian-browser",
  "sleepyturtler/Haven-Browser",
  "can1357/oh-my-pi",
  "QwenLM/qwen-code",
]);

function authorKey(author) {
  return (author?.user?.login || author?.name || "").trim().toLowerCase();
}

function monthWindows(y) {
  const windows = [];
  for (let m = 1; m <= 12; m++) {
    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 1) - 1000);
    windows.push({
      key: `${y}-${String(m).padStart(2, "0")}`,
      startMs: start.getTime(),
      since: start.toISOString().replace(".000", ""),
      until: end.toISOString().replace(".000", ""),
    });
  }
  return windows;
}

const windows = monthWindows(year);

async function fetchMeta(repo) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`https://api.github.com/repos/${repo}`, { headers: restHeaders });
      if (res.status === 404) return { error: "repository not found" };
      if (res.status === 401) return { error: "github unauthorized" };
      if (res.status === 403 || res.status >= 500) {
        const remaining = res.headers.get("x-ratelimit-remaining");
        if (res.status === 403 && remaining === "0") {
          const reset = Number(res.headers.get("x-ratelimit-reset") ?? 0) * 1000;
          const wait = Math.max(1000, reset - Date.now() + 1000);
          if (wait > 15 * 60 * 1000) return { error: "github rate limit reset too far" };
          await sleep(wait);
          continue;
        }
        await sleep(1500 * (attempt + 1));
        continue;
      }
      const data = await res.json();
      return { fork: Boolean(data.fork), createdAt: data.created_at ?? null, owner: data.owner?.login ?? null };
    } catch (err) {
      if (attempt === 3) return { error: err.message };
      await sleep(1500 * (attempt + 1));
    }
  }
  return { error: "unreachable" };
}

async function classifyHistory(repo, meta) {
  if (meta.fork) return { mode: "fork" };
  if (OWN_HISTORY_OVERRIDES.has(repo)) return { mode: "own" };
  if (IMPORTED_HISTORY_OVERRIDES.has(repo)) return { mode: "imported" };
  const createdMs = meta.createdAt ? new Date(meta.createdAt).getTime() : NaN;
  if (Number.isNaN(createdMs)) return { mode: "own" };
  if (createdMs <= Date.UTC(year, 0, 1)) return { mode: "own" };
  const [owner, name] = repo.split("/");
  const until = new Date(createdMs - 1000).toISOString();
  const query = `query { repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { defaultBranchRef { target { ... on Commit {
    preCount: history(first: 1, until: ${JSON.stringify(until)}) { totalCount }
    pre: history(first: 100, until: ${JSON.stringify(until)}) { nodes { author { user { login } name } } }
    post: history(first: 100, since: ${JSON.stringify(meta.createdAt)}) { nodes { author { user { login } name } } }
  } } } } }`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: graphHeaders,
        body: JSON.stringify({ query }),
      });
      if (res.status === 401) return { mode: "own", error: "github unauthorized" };
      if (res.status === 403 || res.status >= 500) {
        await sleep(1500 * (attempt + 1));
        continue;
      }
      const payload = await res.json().catch(() => null);
      if (!payload?.data?.repository) return { mode: "own" };
      const target = payload.data.repository.defaultBranchRef?.target;
      const preCount = target?.preCount?.totalCount ?? 0;
      if (preCount === 0) return { mode: "own" };
      const preNodes = target?.pre?.nodes ?? [];
      const postNodes = target?.post?.nodes ?? [];
      if (preNodes.length === 0) return { mode: "imported" };
      const own = new Set(postNodes.map((c) => authorKey(c.author)).filter(Boolean));
      if (meta.owner) own.add(meta.owner.toLowerCase());
      const ownPre = preNodes.filter((c) => own.has(authorKey(c.author))).length;
      const share = ownPre / preNodes.length;
      if (share >= 0.5) return { mode: "own", share };
      if (share <= 0.05) return { mode: "imported", share };
      return { mode: "ambiguous", share };
    } catch (err) {
      if (attempt === 3) return { mode: "own", error: err.message };
      await sleep(1500 * (attempt + 1));
    }
  }
  return { mode: "own" };
}

function buildQuery(owner, name, sinceFor) {
  const fields = windows
    .map((w, i) => {
      const sinceMs = Math.max(w.startMs, sinceFor);
      const since = new Date(sinceMs).toISOString().replace(".000", "");
      const alias = `m${String(i + 1).padStart(2, "0")}`;
      if (sinceMs > new Date(w.until).getTime()) {
        return `${alias}: defaultBranchRef { target { ... on Commit { history(since: "${w.until}", until: "${w.until}", first: 1) { totalCount } } } }`;
      }
      return `${alias}: defaultBranchRef { target { ... on Commit { history(since: "${since}", until: "${w.until}", first: 1) { totalCount } } } }`;
    })
    .join("\n    ");
  return `query { repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { ${fields} } rateLimit { remaining resetAt } }`;
}

async function queryRepo(repo, sinceFor) {
  const [owner, name] = repo.split("/");
  if (!owner || !name) return { error: "invalid repo" };
  const query = buildQuery(owner, name, sinceFor);
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: graphHeaders,
        body: JSON.stringify({ query }),
      });
      if (res.status === 401) return { error: "github unauthorized" };
      if (res.status === 403) {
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

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, run));
  return results;
}

const projects = JSON.parse(fs.readFileSync(projectsPath, "utf8")).projects ?? [];
const repos = [...new Set(projects.filter((p) => typeof p.repo === "string" && p.repo.includes("/")).map((p) => p.repo))].sort();

const metas = await runPool(repos, 6, (repo, index) => {
  if (index % 20 === 0) console.log(`meta ${index + 1}/${repos.length} ${repo}`);
  return fetchMeta(repo);
});

const classifications = await runPool(repos, 6, async (repo, index) => {
  const meta = metas[index];
  if (meta.error || meta.fork) return { mode: meta.error ? "error" : "fork" };
  if (index % 20 === 0) console.log(`history ${index + 1}/${repos.length} ${repo}`);
  return classifyHistory(repo, meta);
});

const commits = {};
const unmeasured = {};
const toCount = [];
repos.forEach((repo, i) => {
  const meta = metas[i];
  const cls = classifications[i];
  if (meta.error) {
    unmeasured[repo] = meta.error;
  } else if (cls.mode === "fork") {
    unmeasured[repo] = "GitHub fork: upstream history cannot be separated";
  } else if (cls.mode === "ambiguous") {
    unmeasured[repo] = "pre-creation history mixes own and upstream commits";
  } else {
    toCount.push({
      repo,
      createdAt: meta.createdAt,
      floor: cls.mode === "imported" ? meta.createdAt : null,
      history: cls.mode,
    });
  }
});

const counted = await runPool(toCount, 6, async (item, index) => {
  if (index % 20 === 0) console.log(`commits ${index + 1}/${toCount.length} ${item.repo}`);
  const floorMs = item.floor ? new Date(item.floor).getTime() : 0;
  const res = await queryRepo(item.repo, Number.isNaN(floorMs) ? 0 : floorMs);
  return { ...item, res };
});
for (const item of counted) {
  if (item.res.months) {
    commits[item.repo] = {
      total: item.res.months.reduce((a, b) => a + b, 0),
      months: item.res.months,
      createdAt: item.createdAt,
      history: item.history,
    };
  } else {
    unmeasured[item.repo] = item.res.error ?? "unmeasured";
  }
}

const output = {
  year,
  collectedAt: new Date().toISOString(),
  since: `${year}-01-01T00:00:00Z`,
  until: `${year}-12-31T23:59:59Z`,
  source:
    "GitHub GraphQL default-branch commit history, calendar-month windows (UTC); pre-creation history is kept when authored by the project's own authors and excluded when imported upstream; GitHub forks and mixed histories are not measured",
  methodology: "own-commits",
  months: windows.map((w) => w.key),
  commits,
  unmeasured,
};
fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + "\n");
const total = Object.values(commits).reduce((sum, c) => sum + c.total, 0);
console.log(
  `Wrote ${outPath}: ${Object.keys(commits).length} repos measured, ${Object.keys(unmeasured).length} unmeasured, ${total} commits in ${year}`,
);
