import {
  ABANDONED_WINDOW_DAYS,
  DEFAULT_ABANDONED_WINDOW,
  deriveAbandonment,
  deriveFreshness,
  evidenceFor,
  freshnessLabel,
  loadChecks,
  loadProjects,
  projectKey,
  slugFor,
  statusLabel,
  type Project,
  type SnapshotEntry,
} from "./model";

const STALE_DAYS = ABANDONED_WINDOW_DAYS[DEFAULT_ABANDONED_WINDOW];
const DAY_MS = 86_400_000;

export type FeedKind = "added" | "abandoned" | "changed";

export interface FeedItem {
  id: string;
  title: string;
  url: string;
  date: string;
  kind: FeedKind;
  project: string;
  category: string;
  summary: string;
  tags: string[];
}

function isoDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function snapshotAbandoned(entry: SnapshotEntry, at: Date): boolean {
  if (entry.archived) return true;
  if (entry.urlOk === false) return true;
  const last = entry.lastPush ?? entry.lastUpdate ?? null;
  if (!last) return false;
  const time = new Date(last).getTime();
  if (Number.isNaN(time)) return false;
  return at.getTime() - time >= STALE_DAYS * DAY_MS;
}

export function buildFeedItems(siteUrl: string, base: string): FeedItem[] {
  const projects = loadProjects();
  const checks = loadChecks();
  const now = new Date();
  const projectUrl = (slug: string) => `${siteUrl}${base}projects/${slug}/`;
  const byKey = new Map<string, Project>(projects.map((project) => [projectKey(project), project]));

  const items: FeedItem[] = [];

  for (const project of projects) {
    const date = isoDay(project.added);
    if (!date) continue;
    const key = projectKey(project);
    const slug = slugFor(key);
    const evidence = evidenceFor(checks, key);
    const status = statusLabel(deriveAbandonment(evidence, now));
    const freshness = freshnessLabel(deriveFreshness(evidence, now).band);
    const summary = [
      `${project.name} was added to the collection.`,
      project.note,
      `${status} · ${freshness} · ${project.category}.`,
    ]
      .filter(Boolean)
      .join(" ");
    items.push({
      id: `${projectUrl(slug)}#added-${project.added}`,
      title: `${project.name} — Added`,
      url: projectUrl(slug),
      date,
      kind: "added",
      project: project.name,
      category: project.category,
      summary,
      tags: [project.category, status, freshness, "Added"],
    });
  }

  const history = [...(checks.history ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  for (let i = 1; i < history.length; i += 1) {
    const previous = history[i - 1];
    const current = history[i];
    const at = new Date(current.date);
    if (Number.isNaN(at.getTime())) continue;
    for (const [key, entry] of Object.entries(current.projects)) {
      const before = previous.projects?.[key];
      if (!before) continue;
      const project = byKey.get(key);
      if (!project) continue;
      const slug = slugFor(key);
      const wasAbandoned = snapshotAbandoned(before, new Date(previous.date));
      const isAbandoned = snapshotAbandoned(entry, at);
      let change: string | null = null;
      if (!wasAbandoned && isAbandoned) change = "Abandoned";
      else if (wasAbandoned && !isAbandoned) change = "Still pushing";
      else if (!before.archived && entry.archived) change = "Archived";
      else if (before.archived && !entry.archived) change = "Unarchived";
      else if (before.urlOk !== false && entry.urlOk === false) change = "Live site down";
      else if (before.urlOk === false && entry.urlOk !== false) change = "Live site back up";
      if (!change) continue;
      const kind: FeedKind = change === "Abandoned" || change === "Still pushing" ? "abandoned" : "changed";
      const baseSummary = `${project.name} changed on the ${current.date} check: ${change.toLowerCase()}.`;
      const summary = [baseSummary, project.note, `${project.category}.`].filter(Boolean).join(" ");
      items.push({
        id: `${projectUrl(slug)}#${change.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${current.date}`,
        title: `${project.name} — ${change}`,
        url: projectUrl(slug),
        date: at.toISOString(),
        kind,
        project: project.name,
        category: project.category,
        summary,
        tags: [project.category, change],
      });
    }
  }

  const rank: Record<FeedKind, number> = { abandoned: 0, changed: 1, added: 2 };
  return items.sort((a, b) => {
    const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (diff !== 0) return diff;
    const kindDiff = rank[a.kind] - rank[b.kind];
    if (kindDiff !== 0) return kindDiff;
    return a.project.localeCompare(b.project);
  });
}

export function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
