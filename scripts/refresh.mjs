import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import https from "node:https";

const root = path.resolve(import.meta.dirname, "..");
const projectsPath = path.join(root, "data", "projects.json");
const checksPath = path.join(root, "data", "checks.json");
const dryRun = process.argv.includes("--dry-run");
const today = new Date().toISOString().slice(0, 10);
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const sampleArg = process.argv.find((a) => a.startsWith("--sample="));
const onlyArg = process.argv.find((a) => a.startsWith("--only="));

const categories = new Set(["Browsers", "Agents", "Games", "Tools", "Sites"]);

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
      const contributors = await fetchContributors(repo, headers);
      const latestVersion = await fetchLatestVersion(repo, headers);
      return {
        lastPush: data.pushed_at ?? null,
        archived: Boolean(data.archived),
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
  } else {
    gh = {
      lastPush: null,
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
    contributors: gh.contributors ?? prev.contributors ?? null,
    latestVersion: gh.latestVersion ?? prev.latestVersion ?? null,
    createdAt: gh.createdAt ?? prev.createdAt ?? null,
  };
  const githubFields = project.repo
    ? { lastPush: gh.lastPush, archived: gh.archived, stars: gh.stars, ...metadata }
    : { lastPush: null, lastUpdate, archived: false, stars: null, ...metadata };
  if (live) {
    const lastAlive = live.ok ? today : (prevLive?.lastAlive ?? null);
    const alive = { ...live, lastAlive };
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

const next = {
  generatedAt: new Date().toISOString(),
  projects: nextProjects,
  history,
};

console.log(JSON.stringify({ dryRun, date: today, projects: nextProjects, snapshot: todaySnapshot }, null, 2));

if (!dryRun) {
  fs.writeFileSync(checksPath, JSON.stringify(next, null, 2) + "\n");
  console.log(`wrote ${path.relative(root, checksPath)}`);
}
