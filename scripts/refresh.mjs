import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import https from "node:https";

const root = path.resolve(import.meta.dirname, "..");
const projectsPath = path.join(root, "data", "projects.json");
const checksPath = path.join(root, "data", "checks.json");
const activityPath = path.join(root, "data", "activity.json");
const dryRun = process.argv.includes("--dry-run");
const activityOnly = process.argv.includes("--activity-only");
const today = new Date().toISOString().slice(0, 10);
const WINDOW_DAYS = { day: 1, week: 7, month: 30, year: 365 };
const STALE_DAYS = 180;
const WAYBACK_RECHECK_DAYS = 7;
const WAYBACK_DELAY_MS = 600;
const WAYBACK_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const sampleArg = process.argv.find((a) => a.startsWith("--sample="));
const onlyArg = process.argv.find((a) => a.startsWith("--only="));

const categories = new Set(["Browsers", "Agents", "Games", "Tools", "Sites"]);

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

function slugFor(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function projectKey(project) {
  return project.repo ?? slugFor(project.name);
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function githubHeaders() {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "abandoned-refresh",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function fetchContributors(repo, headers) {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/contributors?per_page=1&anon=1`, { headers });
    if (!res.ok) return null;
    const link = res.headers.get("link") ?? "";
    const last = link.match(/[?&]page=(\d+)>;\s*rel="last"/);
    if (last) return Number(last[1]);
    const data = await res.json().catch(() => null);
    return Array.isArray(data) ? data.length : null;
  } catch {
    return null;
  }
}

async function fetchLatestVersion(repo, headers) {
  try {
    const release = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers });
    if (release.ok) {
      const data = await release.json().catch(() => null);
      if (data?.tag_name) return data.tag_name;
    }
    const tags = await fetch(`https://api.github.com/repos/${repo}/tags?per_page=1`, { headers });
    if (tags.ok) {
      const data = await tags.json().catch(() => null);
      if (Array.isArray(data) && data[0]?.name) return data[0].name;
    }
  } catch {}
  return null;
}

async function fetchCommitCount(repo, since, until, headers) {
  try {
    const url = `https://api.github.com/repos/${repo}/commits?since=${encodeURIComponent(since)}&until=${encodeURIComponent(until)}&per_page=1`;
    const res = await fetch(url, { headers });
    if (!res.ok) return null;
    const link = res.headers.get("link") ?? "";
    const last = link.match(/[?&]page=(\d+)>;\s*rel="last"/);
    if (last) return Number(last[1]);
    const data = await res.json().catch(() => null);
    return Array.isArray(data) ? data.length : null;
  } catch {
    return null;
  }
}

async function fetchLastCommit(repo, headers) {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/commits?per_page=1`, { headers });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const commit = Array.isArray(data) ? data[0]?.commit : null;
    return commit?.committer?.date ?? commit?.author?.date ?? null;
  } catch {
    return null;
  }
}

async function classifyHistory(repo, meta) {
  if (meta.fork) return "fork";
  if (OWN_HISTORY_OVERRIDES.has(repo)) return "own";
  if (IMPORTED_HISTORY_OVERRIDES.has(repo)) return "imported";
  const createdMs = meta.createdAt ? new Date(meta.createdAt).getTime() : NaN;
  if (Number.isNaN(createdMs)) return "own";
  if (createdMs <= Date.now() - 365 * 86_400_000) return "own";
  const [owner, name] = repo.split("/");
  const until = new Date(createdMs - 1000).toISOString();
  const query = `query { repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { defaultBranchRef { target { ... on Commit {
    preCount: history(first: 1, until: ${JSON.stringify(until)}) { totalCount }
    pre: history(first: 100, until: ${JSON.stringify(until)}) { nodes { author { user { login } name } } }
    post: history(first: 100, since: ${JSON.stringify(meta.createdAt)}) { nodes { author { user { login } name } } }
  } } } } }`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: { ...githubHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      if (!res.ok) {
        await sleep(1500 * (attempt + 1));
        continue;
      }
      const payload = await res.json().catch(() => null);
      const target = payload?.data?.repository?.defaultBranchRef?.target;
      const preCount = target?.preCount?.totalCount ?? 0;
      if (preCount === 0) return "own";
      const preNodes = target?.pre?.nodes ?? [];
      const postNodes = target?.post?.nodes ?? [];
      if (preNodes.length === 0) return "imported";
      const own = new Set(postNodes.map((c) => authorKey(c.author)).filter(Boolean));
      if (meta.owner) own.add(meta.owner.toLowerCase());
      const ownPre = preNodes.filter((c) => own.has(authorKey(c.author))).length;
      const share = ownPre / preNodes.length;
      if (share >= 0.5) return "own";
      if (share <= 0.05) return "imported";
      return "ambiguous";
    } catch {
      await sleep(1500 * (attempt + 1));
    }
  }
  return "own";
}

function windowFloor(now, days, createdAt, imported) {
  const created = createdAt ? new Date(createdAt).getTime() : NaN;
  const floor = imported && !Number.isNaN(created) ? created : -Infinity;
  return new Date(Math.max(now.getTime() - days * 86_400_000, floor)).toISOString();
}

async function fetchActivity(repo, headers, now, meta = {}) {
  const mode = meta.historyMode ?? (meta.fork ? "fork" : "own");
  if (mode === "fork" || mode === "ambiguous") return { day: null, week: null, month: null, year: null };
  const until = now.toISOString();
  const counts = await Promise.all(
    Object.entries(WINDOW_DAYS).map(([windowName, days]) => {
      const since = windowFloor(now, days, meta.createdAt, mode === "imported");
      return fetchCommitCount(repo, since, until, headers).then((count) => [windowName, count]);
    }),
  );
  const entry = Object.fromEntries(counts);
  return Object.values(entry).every((value) => value == null) ? null : entry;
}

function mergeActivity(nextActivity, previousActivity, key, entry, unmeasured = false) {
  if (unmeasured) {
    nextActivity[key] = entry;
  } else if (entry && Object.values(entry).some((value) => value != null)) {
    nextActivity[key] = entry;
  } else if (previousActivity.projects?.[key]) {
    nextActivity[key] = previousActivity.projects[key];
  }
}

async function fetchRepoMeta(repo, headers = githubHeaders()) {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}`, { headers });
    if (!res.ok) return { error: `github ${res.status}` };
    const data = await res.json();
    return {
      fork: Boolean(data.fork),
      createdAt: data.created_at ?? null,
      owner: data.owner?.login ?? null,
    };
  } catch (err) {
    return { error: err.message };
  }
}

async function fetchGitHub(repo) {
  const headers = githubHeaders();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`https://api.github.com/repos/${repo}`, { headers });
      if (res.status === 404) return { error: "repo not found" };
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        if (attempt === 0) continue;
        return { error: `github ${res.status}${text ? `: ${text.slice(0, 120)}` : ""}` };
      }
      const data = await res.json();
      const [contributors, latestVersion, lastCommit] = await Promise.all([
        fetchContributors(repo, headers),
        fetchLatestVersion(repo, headers),
        fetchLastCommit(repo, headers),
      ]);
      return {
        lastPush: data.pushed_at ?? null,
        lastCommit,
        archived: Boolean(data.archived),
        fork: Boolean(data.fork),
        owner: data.owner?.login ?? null,
        stars: typeof data.stargazers_count === "number" ? data.stargazers_count : null,
        contributors,
        latestVersion,
        createdAt: data.created_at ?? null,
      };
    } catch (err) {
      if (attempt === 0) continue;
      return { error: err.message };
    }
  }
  return { error: "unreachable" };
}

function requestStatus(url, redirectsLeft = 5) {
  return new Promise((resolve) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      resolve({ status: null, ok: false, error: "invalid url", tlsExpiresAt: null });
      return;
    }
    const lib = parsed.protocol === "https:" ? https : http;
    const req = lib.get(
      parsed,
      { timeout: 10000, headers: { "User-Agent": "abandoned-check/1.0", Accept: "*/*" } },
      (res) => {
        let tlsExpiresAt = null;
        try {
          const cert = res.socket?.getPeerCertificate?.();
          if (cert?.valid_to) tlsExpiresAt = new Date(cert.valid_to).toISOString();
        } catch {}
        const location = res.headers.location;
        const isRedirect = [301, 302, 303, 307, 308].includes(res.statusCode) && location;
        res.resume();
        if (isRedirect && redirectsLeft > 0) {
          const next = new URL(location, parsed).toString();
          requestStatus(next, redirectsLeft - 1).then(resolve);
          return;
        }
        resolve({
          status: res.statusCode,
          ok: res.statusCode >= 200 && res.statusCode < 400,
          tlsExpiresAt,
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (err) =>
      resolve({ status: null, ok: false, error: err.code || err.message, tlsExpiresAt: null }),
    );
  });
}

async function checkLive(url) {
  const checkedAt = new Date().toISOString();
  if (!url) return null;
  const res = await requestStatus(url);
  return {
    url,
    ok: res.ok,
    status: res.status,
    error: res.ok ? undefined : res.error,
    tlsExpiresAt: res.tlsExpiresAt ?? null,
    checkedAt,
  };
}

function waybackDate(timestamp) {
  if (!timestamp || timestamp.length < 8) return null;
  return `${timestamp.slice(0, 4)}-${timestamp.slice(4, 6)}-${timestamp.slice(6, 8)}`;
}

async function fetchWaybackTimestamp(url, last) {
  const params = new URLSearchParams({
    url,
    output: "json",
    limit: last ? "-1" : "1",
    fl: "timestamp",
    collapse: "timestamp:6",
  });
  const endpoint = `https://web.archive.org/cdx/search/cdx?${params.toString()}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(endpoint, {
        headers: { "User-Agent": WAYBACK_UA, Accept: "application/json" },
        signal: AbortSignal.timeout(20000),
      });
      if (res.status === 429) {
        if (attempt === 0) {
          await sleep(3000);
          continue;
        }
        return null;
      }
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      if (!Array.isArray(data) || data.length === 0) return null;
      if (data[0]?.[0] === "timestamp") return data[1]?.[0] ?? null;
      return data[0]?.[0] ?? null;
    } catch {
      if (attempt === 0) {
        await sleep(1000);
        continue;
      }
      return null;
    }
  }
  return null;
}

async function fetchWayback(url) {
  const first = await fetchWaybackTimestamp(url, false);
  await sleep(Math.floor(WAYBACK_DELAY_MS / 2));
  const last = await fetchWaybackTimestamp(url, true);
  if (!first && !last) return null;
  return { firstArchived: waybackDate(first), lastArchived: waybackDate(last) };
}

function revivalFromHistory(history, key) {
  const rows = history
    .filter((row) => row.projects?.[key]?.lastPush)
    .sort((a, b) => a.date.localeCompare(b.date));
  let stalePush = null;
  let revivedAt = null;
  for (const row of rows) {
    const push = row.projects[key].lastPush;
    const pushMs = new Date(push).getTime();
    const snapshotMs = new Date(row.date).getTime();
    if (Number.isNaN(pushMs) || Number.isNaN(snapshotMs)) continue;
    if (stalePush) {
      const staleMs = new Date(stalePush).getTime();
      if (!Number.isNaN(staleMs) && pushMs > staleMs) revivedAt = push;
    }
    if (snapshotMs - pushMs >= STALE_DAYS * 86_400_000) stalePush = push;
  }
  return { revived: revivedAt !== null, revivedAt };
}

const projectsFile = readJson(projectsPath, null);
if (!projectsFile || !Array.isArray(projectsFile.projects)) {
  console.error("data/projects.json missing or has no projects array");
  process.exit(1);
}

const seen = new Set();
for (const p of projectsFile.projects) {
  if (!p.name || !categories.has(p.category)) {
    console.error(`invalid project entry: ${JSON.stringify(p)}`);
    process.exit(1);
  }
  const key = projectKey(p).toLowerCase();
  if (seen.has(key)) {
    console.error(`duplicate project key: ${key}`);
    process.exit(1);
  }
  seen.add(key);
}

let targets = projectsFile.projects;
if (sampleArg) {
  const sample = Number(sampleArg.split("=")[1]);
  if (!Number.isInteger(sample) || sample < 1) {
    console.error(`invalid --sample value: ${sampleArg}`);
    process.exit(1);
  }
  targets = targets.slice(0, sample);
}
if (onlyArg) {
  const wanted = new Set(onlyArg.slice("--only=".length).split(",").filter(Boolean));
  targets = targets.filter((p) => wanted.has(projectKey(p)));
}

const previousActivity = readJson(activityPath, { generatedAt: null, projects: {} });
const allKeys = new Set(projectsFile.projects.map((p) => projectKey(p)));
const nextActivity = {};
for (const [key, entry] of Object.entries(previousActivity.projects ?? {})) {
  if (allKeys.has(key)) nextActivity[key] = entry;
}
const activityNow = new Date();
const activityHeaders = githubHeaders();

if (activityOnly) {
  for (const project of targets) {
    if (!project.repo) continue;
    const key = projectKey(project);
    const meta = await fetchRepoMeta(project.repo, activityHeaders);
    if (meta.error) {
      console.warn(`[warn] ${project.repo}: github lookup failed (${meta.error}), keeping previous activity`);
      continue;
    }
    const historyMode = await classifyHistory(project.repo, meta);
    const entry = await fetchActivity(project.repo, activityHeaders, activityNow, { ...meta, historyMode });
    mergeActivity(nextActivity, previousActivity, key, entry, historyMode === "fork" || historyMode === "ambiguous");
    console.log(`activity ${key}: ${JSON.stringify(entry)}`);
  }
  const activityOut = { generatedAt: new Date().toISOString(), projects: nextActivity };
  if (!dryRun) {
    fs.writeFileSync(activityPath, JSON.stringify(activityOut, null, 2) + "\n");
    console.log(`wrote ${path.relative(root, activityPath)}`);
  }
  process.exit(0);
}

const previous = readJson(checksPath, { generatedAt: null, projects: {}, history: [] });
const nextProjects = {};
const todaySnapshot = {};

for (const project of targets) {
  const key = projectKey(project);
  const prev = previous.projects?.[key] ?? {};
  const lastUpdate = project.repo ? (prev.lastUpdate ?? null) : (project.updated ?? prev.lastUpdate ?? null);
  let gh;
  if (project.repo) {
    gh = await fetchGitHub(project.repo);
    if (gh.error) {
      console.warn(`[warn] ${project.repo}: github lookup failed (${gh.error}), keeping previous evidence`);
      if (previous.projects?.[key]) nextProjects[key] = previous.projects[key];
      continue;
    }
    const historyMode = await classifyHistory(project.repo, {
      fork: gh.fork,
      createdAt: gh.createdAt,
      owner: gh.owner,
    });
    const activity = await fetchActivity(project.repo, activityHeaders, activityNow, {
      fork: gh.fork,
      createdAt: gh.createdAt,
      historyMode,
    });
    mergeActivity(
      nextActivity,
      previousActivity,
      key,
      activity,
      historyMode === "fork" || historyMode === "ambiguous",
    );
  } else {
    gh = {
      lastPush: null,
      lastCommit: null,
      archived: false,
      stars: null,
      contributors: project.contributors ?? prev.contributors ?? null,
      latestVersion: prev.latestVersion ?? null,
      createdAt: project.released ?? null,
    };
  }

  const live = await checkLive(project.url);
  const prevLive = prev.live ?? null;
  const metadata = {
    lastCommit: gh.lastCommit ?? prev.lastCommit ?? null,
    contributors: gh.contributors ?? prev.contributors ?? null,
    latestVersion: gh.latestVersion ?? prev.latestVersion ?? null,
    createdAt: gh.createdAt ?? prev.createdAt ?? null,
  };
  const githubFields = project.repo
    ? { lastPush: gh.lastPush, archived: gh.archived, stars: gh.stars, ...metadata }
    : { lastPush: null, lastUpdate, archived: false, stars: null, ...metadata };
  if (live) {
    const lastAlive = live.ok ? today : (prevLive?.lastAlive ?? null);
    const sameUrl = prevLive && prevLive.url === project.url;
    let firstArchived = sameUrl ? (prevLive?.firstArchived ?? null) : null;
    let lastArchived = sameUrl ? (prevLive?.lastArchived ?? null) : null;
    let waybackCheckedAt = sameUrl ? (prevLive?.waybackCheckedAt ?? null) : null;
    const waybackFresh =
      waybackCheckedAt && Date.now() - new Date(waybackCheckedAt).getTime() < WAYBACK_RECHECK_DAYS * 86_400_000;
    if (!waybackFresh) {
      await sleep(WAYBACK_DELAY_MS);
      const wayback = await fetchWayback(project.url);
      if (wayback) {
        firstArchived = wayback.firstArchived ?? firstArchived;
        lastArchived = wayback.lastArchived ?? lastArchived;
        waybackCheckedAt = new Date().toISOString();
      }
    }
    const alive = { ...live, lastAlive, firstArchived, lastArchived, waybackCheckedAt };
    nextProjects[key] = {
      ...githubFields,
      live: alive,
    };
    todaySnapshot[key] = {
      ...githubFields,
      urlOk: alive.ok,
      urlStatus: alive.status,
    };
  } else {
    nextProjects[key] = {
      ...githubFields,
      live: null,
    };
    todaySnapshot[key] = {
      ...githubFields,
      urlOk: null,
      urlStatus: null,
    };
  }
}

const history = [...(previous.history ?? [])].filter((h) => h.date !== today);
history.push({ date: today, projects: todaySnapshot });
history.sort((a, b) => a.date.localeCompare(b.date));

for (const key of Object.keys(nextProjects)) {
  const derived = revivalFromHistory(history, key);
  const revivedAt = derived.revivedAt ?? previous.projects?.[key]?.revivedAt ?? null;
  nextProjects[key] = { ...nextProjects[key], revived: Boolean(revivedAt), revivedAt };
}

const next = {
  generatedAt: new Date().toISOString(),
  projects: nextProjects,
  history,
};

const activityOut = { generatedAt: new Date().toISOString(), projects: nextActivity };

console.log(
  JSON.stringify({ dryRun, date: today, projects: nextProjects, snapshot: todaySnapshot, activity: nextActivity }, null, 2),
);

if (!dryRun) {
  fs.writeFileSync(checksPath, JSON.stringify(next, null, 2) + "\n");
  console.log(`wrote ${path.relative(root, checksPath)}`);
  fs.writeFileSync(activityPath, JSON.stringify(activityOut, null, 2) + "\n");
  console.log(`wrote ${path.relative(root, activityPath)}`);
}
