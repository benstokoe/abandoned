import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const projectsPath = path.join(root, "data", "projects.json");
const CATEGORIES = ["Browsers", "Agents", "Games", "Tools", "Sites"];
const dryRun = process.argv.includes("--dry-run");
const bodyFileArg = process.argv.find((a) => a.startsWith("--body-file="));
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const apiBase = process.env.GITHUB_API_URL || "https://api.github.com";
const repository = process.env.GITHUB_REPOSITORY || "benstokoe/abandoned";
const issueNumber = process.env.ISSUE_NUMBER || "";
const issueAuthor = process.env.ISSUE_AUTHOR || "";
const issueLabels = (process.env.ISSUE_LABELS || "")
  .split(",")
  .map((label) => label.trim().toLowerCase())
  .filter(Boolean);
const siteUrl = (process.env.SITE_URL || "https://benstokoe.github.io/abandoned/").replace(/\/?$/, "/");
const today = new Date().toISOString().slice(0, 10);

function issueBody() {
  if (bodyFileArg) return fs.readFileSync(bodyFileArg.slice("--body-file=".length), "utf8");
  return process.env.ISSUE_BODY ?? "";
}

function slugFor(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function readProjects() {
  return JSON.parse(fs.readFileSync(projectsPath, "utf8"));
}

function githubHeaders() {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "abandoned-submission",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function github(pathname, options = {}) {
  const res = await fetch(`${apiBase}${pathname}`, {
    ...options,
    headers: { ...githubHeaders(), ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, ok: res.ok, data };
}

function parseIssueForm(markdown) {
  const fields = {};
  const sections = String(markdown ?? "")
    .replace(/\r\n/g, "\n")
    .split(/^### /m)
    .slice(1);
  for (const section of sections) {
    const [heading, ...rest] = section.split("\n");
    if (!heading) continue;
    fields[heading.trim().toLowerCase()] = rest.join("\n").trim();
  }
  return fields;
}

function cleanValue(value) {
  const text = (value ?? "").trim();
  if (!text || /^_no response_$/i.test(text)) return "";
  return text;
}

function normalizeRepo(input) {
  let value = input.trim();
  const urlMatch = value.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (urlMatch) value = `${urlMatch[1]}/${urlMatch[2]}`;
  return value.replace(/\.git$/i, "").replace(/\/+$/, "");
}

function normalizeUrl(input) {
  const value = input.trim();
  if (!value) return "";
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

function checkboxChecked(value) {
  return /^\s*-\s*\[x\]/im.test(String(value ?? ""));
}

function parseSubmission(markdown) {
  const fields = parseIssueForm(markdown);
  const read = (...labels) => cleanValue(labels.map((label) => fields[label]).find((v) => v !== undefined));
  return {
    name: read("name"),
    rawRepo: read("github repository", "repository"),
    rawUrl: read("live url", "url"),
    rawCategory: read("category"),
    note: read("what is it, and what makes it vibe-coded?", "what is it, and what makes it vibe coded?", "note"),
    upForAdoption: checkboxChecked(fields["adoption (optional)"] ?? fields["adoption"]),
  };
}

function validate(submission, projects) {
  const errors = [];
  const name = submission.name.replace(/\s+/g, " ").trim();
  if (!name) errors.push("Name is missing.");
  else if (name.length > 80) errors.push("Name is longer than 80 characters.");

  const repo = normalizeRepo(submission.rawRepo);
  const repoPattern = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
  if (!submission.rawRepo) errors.push("GitHub repository is missing.");
  else if (!repoPattern.test(repo)) errors.push(`GitHub repository "${submission.rawRepo}" is not in owner/name form.`);

  const category = CATEGORIES.find((c) => c.toLowerCase() === submission.rawCategory.toLowerCase());
  if (!submission.rawCategory) errors.push("Category is missing.");
  else if (!category) errors.push(`Category "${submission.rawCategory}" is not one of ${CATEGORIES.join(", ")}.`);

  const note = submission.note.replace(/\r\n/g, "\n").trim();
  if (!note) errors.push("The plaque note is missing.");
  else if (note.length > 600) errors.push("The plaque note is longer than 600 characters.");

  let url = "";
  if (submission.rawUrl) {
    url = normalizeUrl(submission.rawUrl);
    if (!url) errors.push(`Live URL "${submission.rawUrl}" is not a valid http(s) URL.`);
  }

  return { errors, name, repo, category, note, url, upForAdoption: submission.upForAdoption };
}

async function verifyRepo(repo) {
  const res = await github(`/repos/${repo}`);
  if (res.status === 404) return { ok: false, reason: `GitHub repository \`${repo}\` does not exist or is private.` };
  if (res.status === 451) return { ok: false, reason: `GitHub repository \`${repo}\` is unavailable.` };
  if (!res.ok) throw new Error(`GitHub API returned ${res.status} checking ${repo}`);
  const data = res.data;
  if (!data?.full_name) return { ok: false, reason: `GitHub repository \`${repo}\` could not be read.` };
  return { ok: true, fullName: data.full_name, archived: !!data.archived };
}

function findDuplicate(projects, repo, name) {
  const repoKey = repo.toLowerCase();
  const nameKey = slugFor(name);
  const byRepo = projects.find((p) => p.repo && p.repo.toLowerCase() === repoKey);
  if (byRepo) return byRepo;
  return projects.find((p) => slugFor(p.name) === nameKey && !p.repo) ?? null;
}

function projectUrl(project) {
  return `${siteUrl}projects/${slugFor(project.repo ?? slugFor(project.name))}/`;
}

function entryFor({ name, repo, url, category, note, upForAdoption }) {
  return {
    name,
    repo,
    url: url || null,
    category,
    added: today,
    note,
    ...(upForAdoption ? { upForAdoption: true } : {}),
  };
}

function parseCorrection(markdown) {
  const fields = parseIssueForm(markdown);
  const read = (...labels) => cleanValue(labels.map((label) => fields[label]).find((v) => v !== undefined));
  const rawReport = read("what should be updated?", "what should be updated");
  return {
    project: read("project"),
    rawReport,
    details: read("the correction", "correction", "details"),
    source: read("source url", "source"),
    evidence: checkboxChecked(read("evidence check")),
  };
}

function reportKind(rawReport) {
  const value = rawReport.toLowerCase();
  if (value.includes("adopted")) return "adopted";
  if (value.includes("looking for a maintainer")) return "looking";
  if (value.includes("record correction")) return "correction";
  if (value.includes("still alive")) return "still-alive";
  return "";
}

function isStillAliveIssue(markdown) {
  if (issueLabels.includes("still-alive")) return true;
  if (issueLabels.includes("submission")) return false;
  return /^### project\s*$/im.test(markdown);
}

function findProject(projects, input) {
  const raw = input.trim();
  if (!raw) return null;
  const asRepo = normalizeRepo(raw).toLowerCase();
  const byRepo = projects.find((p) => p.repo && p.repo.toLowerCase() === asRepo);
  if (byRepo) return byRepo;
  const asSlug = slugFor(raw);
  return (
    projects.find((p) => slugFor(p.repo ?? "") === asSlug || slugFor(p.name) === asSlug) ??
    projects.find((p) => p.name.toLowerCase() === raw.toLowerCase()) ??
    null
  );
}

function validateCorrection(correction, projects) {
  const errors = [];
  const kind = reportKind(correction.rawReport);
  if (!correction.project) errors.push("Project is missing.");
  if (!correction.rawReport) errors.push("What should be updated is missing.");
  else if (!kind) errors.push(`Report type "${correction.rawReport}" is not one of the form options.`);
  const project = findProject(projects, correction.project);
  if (correction.project && !project) {
    errors.push(`\`${correction.project}\` is not in the collection. Open a submission instead if it is a new project.`);
  }
  const details = correction.details.replace(/\r\n/g, "\n").trim();
  if (!details) errors.push("The correction is missing.");
  else if (details.length > 600) errors.push("The correction is longer than 600 characters.");

  let source = "";
  if (correction.source) {
    source = normalizeUrl(correction.source);
    if (!source) errors.push(`Source URL "${correction.source}" is not a valid http(s) URL.`);
  }
  return { errors, kind, project, details, source };
}

function applyCorrection(entry, kind, details, source) {
  entry.adoptionNote = details;
  if (source) entry.adoptionSource = source;
  if (kind === "looking") {
    entry.upForAdoption = true;
    delete entry.adopted;
  } else if (kind === "adopted") {
    entry.adopted = true;
    delete entry.upForAdoption;
  }
}

function handleCorrection(markdown) {
  const projects = readProjects();
  const correction = parseCorrection(markdown);
  const parsed = validateCorrection(correction, projects.projects ?? []);

  if (parsed.errors.length > 0) {
    return (async () => {
      const body = [
        "I could not turn this report into a correction yet:",
        "",
        ...parsed.errors.map((error) => `- ${error}`),
        "",
        "Edit the issue and use the form fields above; the workflow re-checks it when it is edited.",
      ].join("\n");
      await commentIssue(body);
      await setLabel("needs-info");
      writeOutput("outcome", "invalid");
      console.log(`Invalid still-alive report: ${parsed.errors.join(" ")}`);
    })();
  }

  const { project, kind, details, source } = parsed;
  const projectLink = projectUrl(project);
  if (kind !== "looking" && kind !== "adopted") {
    return (async () => {
      const label = kind === "still-alive" ? "Still alive" : "Record correction";
      if (dryRun) {
        console.log(`[dry-run] curator note:\n${label} for ${project.name}: ${details}${source ? ` (${source})` : ""}`);
        writeOutput("outcome", "dry-run");
        return;
      }
      await commentIssue(
        [
          `**${label} for ${project.name}** (${projectLink}) — proposed by @${issueAuthor || "a visitor"}.`,
          "",
          `> ${details.replace(/\n/g, "\n> ")}`,
          source ? `\nSource: ${source}` : "",
          "",
          "No pull request: this needs the curator to check the evidence and edit the record by hand.",
        ]
          .filter((line, index, lines) => line !== "" || lines[index - 1] !== "")
          .join("\n"),
      );
      await setLabel("ready-for-human");
      writeOutput("outcome", "commented");
      console.log(`Left a curator note for ${project.name} (${kind})`);
    })();
  }

  const flag = kind === "adopted" ? "Adopted" : "Looking for a maintainer";
  if (dryRun) {
    const next = structuredClone(project);
    applyCorrection(next, kind, details, source);
    console.log(`[dry-run] would update ${project.name}:\n${JSON.stringify(next, null, 2)}`);
    writeOutput("outcome", "dry-run");
    return Promise.resolve();
  }

  return (async () => {
    const branch = `still-alive/issue-${issueNumber}`;
    const existing = await existingPullRequest(branch);
    if (existing) {
      await commentIssue(`Already proposed for review: ${existing}`);
      writeOutput("outcome", "existing");
      console.log(`Open PR already exists: ${existing}`);
      return;
    }

    const data = readProjects();
    const entry = findProject(data.projects ?? [], project.repo ?? project.name);
    if (!entry) throw new Error(`Project ${project.name} disappeared from data/projects.json`);
    applyCorrection(entry, kind, details, source);
    fs.writeFileSync(projectsPath, `${JSON.stringify(data, null, 2)}\n`);
    run("git", ["checkout", "-b", branch]);
    run("git", ["add", "data/projects.json"]);
    const subject = `fix(data): mark ${project.name} ${kind === "adopted" ? "adopted" : "looking for a maintainer"}`.slice(0, 50);
    const message = [
      subject,
      "",
      `Applies the still-alive report #${issueNumber} for ${project.name}.`,
      `Reported by @${issueAuthor || "a visitor"}; the curator merges.`,
    ].join("\n");
    run("git", ["commit", "-m", message]);
    run("git", ["push", "-u", "origin", branch]);

    const prTitle = `Mark ${project.name} as ${kind === "adopted" ? "adopted" : "looking for a maintainer"} from still-alive #${issueNumber}`;
    const prBody = [
      `Updates **${project.name}** from still-alive report #${issueNumber} by @${issueAuthor || "a visitor"}.`,
      "",
      `- Status: ${flag}`,
      `- Proposed wording: ${details}`,
      `- Source: ${source || "none"}`,
      `- Entry: ${projectLink}`,
      "",
      `This is a curator gate: the change goes live only when @benstokoe merges this pull request.`,
    ].join("\n");
    const created = await github(`/repos/${repository}/pulls`, {
      method: "POST",
      body: JSON.stringify({ title: prTitle, head: branch, base: "main", body: prBody }),
    });
    if (!created.ok) throw new Error(`Could not open pull request: ${created.status} ${JSON.stringify(created.data)}`);
    const prUrl = created.data.html_url;
    await commentIssue(
      [
        `Opened a pull request for the curator: ${prUrl}`,
        "",
        `It marks **${project.name}** as ${flag.toLowerCase()}. Nothing is live until the curator reviews and merges it.`,
      ].join("\n"),
    );
    writeOutput("outcome", "created");
    writeOutput("pr", prUrl);
    console.log(`Opened ${prUrl}`);
  })();
}

function addProject(entry) {
  const data = readProjects();
  data.projects.push(entry);
  fs.writeFileSync(projectsPath, `${JSON.stringify(data, null, 2)}\n`);
}

function run(command, args, options = {}) {
  return execFileSync(command, args, { cwd: root, encoding: "utf8", ...options }).trim();
}

async function existingPullRequest(branch) {
  const owner = repository.split("/")[0];
  const res = await github(`/repos/${repository}/pulls?state=all&head=${encodeURIComponent(`${owner}:${branch}`)}`);
  if (!res.ok) return null;
  const open = Array.isArray(res.data) ? res.data.find((pr) => pr.state === "open") ?? res.data[0] : null;
  return open?.html_url ?? null;
}

async function commentIssue(body) {
  if (dryRun) {
    console.log(`\n[dry-run] issue comment:\n${body}`);
    return;
  }
  const res = await github(`/repos/${repository}/issues/${issueNumber}/comments`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
  if (!res.ok) throw new Error(`Could not comment on issue #${issueNumber}: ${res.status}`);
}

async function setLabel(label) {
  if (dryRun) return;
  const res = await github(`/repos/${repository}/issues/${issueNumber}/labels`, {
    method: "POST",
    body: JSON.stringify({ labels: [label] }),
  });
  if (!res.ok) console.error(`Could not add label ${label}: ${res.status}`);
}

function writeOutput(name, value) {
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

async function main() {
  if (isStillAliveIssue(issueBody())) {
    await handleCorrection(issueBody());
    return;
  }
  const projects = readProjects().projects ?? [];
  const submission = parseSubmission(issueBody());
  const parsed = validate(submission, projects);

  if (parsed.errors.length > 0) {
    const body = [
      "I could not turn this submission into a pull request yet:",
      "",
      ...parsed.errors.map((error) => `- ${error}`),
      "",
      "Edit the issue and use the form fields above; the workflow re-checks it when it is edited.",
    ].join("\n");
    await commentIssue(body);
    await setLabel("needs-info");
    writeOutput("outcome", "invalid");
    console.log(`Invalid submission: ${parsed.errors.join(" ")}`);
    return;
  }

  const verified = await verifyRepo(parsed.repo);
  if (!verified.ok) {
    await commentIssue(
      [`I could not turn this submission into a pull request yet:`, "", `- ${verified.reason}`, "", "Fix the repository field to a public GitHub repository (owner/name)."].join("\n"),
    );
    await setLabel("needs-info");
    writeOutput("outcome", "invalid");
    console.log(verified.reason);
    return;
  }

  const duplicate = findDuplicate(projects, verified.fullName, parsed.name);
  if (duplicate) {
    const link = projectUrl(duplicate);
    await commentIssue(
      [
        `Already in the collection: **${duplicate.name}**${duplicate.repo ? ` (\`${duplicate.repo}\`)` : ""}.`,
        "",
        `See it here: ${link}`,
        "",
        "No pull request opened. If this is a different project, open a new submission with its own repository.",
      ].join("\n"),
    );
    writeOutput("outcome", "duplicate");
    console.log(`Duplicate of ${duplicate.name} (${duplicate.repo ?? "no repo"})`);
    return;
  }

  const entry = entryFor(parsed);
  if (dryRun) {
    console.log(`[dry-run] would add:\n${JSON.stringify(entry, null, 2)}`);
    writeOutput("outcome", "dry-run");
    return;
  }

  const branch = `submission/issue-${issueNumber}`;
  const existing = await existingPullRequest(branch);
  if (existing) {
    await commentIssue(`Already proposed for review: ${existing}`);
    writeOutput("outcome", "existing");
    console.log(`Open PR already exists: ${existing}`);
    return;
  }

  const evidenceChecked = /- \[x\]/i.test(issueBody());
  addProject(entry);
  run("git", ["checkout", "-b", branch]);
  run("git", ["add", "data/projects.json"]);
  const subject = `feat(data): add ${parsed.name}`.slice(0, 50);
  const message = [
    subject,
    "",
    `Adds ${parsed.name} (${verified.fullName}) from submission issue #${issueNumber}.`,
    `Evidence box checked on the issue: ${evidenceChecked ? "yes" : "no"}.`,
    `Proposed by @${issueAuthor || "submitter"}; the curator merges.`,
  ].join("\n");
  run("git", ["commit", "-m", message]);
  run("git", ["push", "-u", "origin", branch]);

  const prTitle = `Add ${parsed.name} from submission #${issueNumber}`;
  const prBody = [
    `Adds **${parsed.name}** to the collection from submission #${issueNumber} by @${issueAuthor || "a visitor"}.`,
    "",
    `- Repository: https://github.com/${verified.fullName}`,
    `- Live URL: ${entry.url ?? "none"}`,
    `- Category: ${entry.category}`,
    `- Note: ${entry.note}`,
    "",
    `This is a curator gate: the entry goes live only when @benstokoe merges this pull request.`,
  ].join("\n");
  const created = await github(`/repos/${repository}/pulls`, {
    method: "POST",
    body: JSON.stringify({ title: prTitle, head: branch, base: "main", body: prBody }),
  });
  if (!created.ok) throw new Error(`Could not open pull request: ${created.status} ${JSON.stringify(created.data)}`);
  const prUrl = created.data.html_url;
  await commentIssue(
    [
      `Opened a pull request for the curator: ${prUrl}`,
      "",
      `It adds **${parsed.name}** as a ${entry.category} entry. Nothing is live until the curator reviews and merges it.`,
    ].join("\n"),
  );
  writeOutput("outcome", "created");
  writeOutput("pr", prUrl);
  console.log(`Opened ${prUrl}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
