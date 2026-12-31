import { readFileSync } from "node:fs";
import path from "node:path";
import {
  deriveAbandonment,
  deriveFreshness,
  evidenceFor,
  freshnessLabel,
  lastActivityFor,
  projectKey,
  revivalFor,
  slugFor,
  type Abandonment,
  type Category,
  type ChecksFile,
  type Freshness,
  type FreshnessBand,
  type Project,
  type ProjectEvidence,
  type Revival,
} from "./model";

export type CollectionStatus = "abandoned" | "pushing" | "unobserved";
export type CollectionSort = "stars" | "newest" | "oldest" | "name";

export interface CollectionFilter {
  category?: Category;
  status?: CollectionStatus;
  freshness?: FreshnessBand[];
  ai?: string[];
  minStars?: number;
  archived?: boolean;
  revived?: boolean;
  revivedYear?: number;
}

export interface CollectionDefinition {
  slug: string;
  title: string;
  description: string;
  filter: CollectionFilter;
  sort?: CollectionSort;
  limit?: number;
}

export interface CollectionEntry {
  project: Project;
  key: string;
  slug: string;
  evidence?: ProjectEvidence;
  abandonment: Abandonment;
  freshness: Freshness;
  revival: Revival;
  activity: string | null;
  activityMs: number | null;
  stars: number | null;
}

export interface ResolvedCollection extends CollectionDefinition {
  entries: CollectionEntry[];
  total: number;
}

const dataRoot = path.resolve(process.cwd(), "data");

export function loadCollections(): CollectionDefinition[] {
  try {
    const raw = JSON.parse(readFileSync(path.join(dataRoot, "collections.json"), "utf8")) as {
      collections?: CollectionDefinition[];
    };
    return Array.isArray(raw.collections) ? raw.collections : [];
  } catch {
    return [];
  }
}

function statusOf(abandonment: Abandonment): CollectionStatus {
  if (!abandonment.observed) return "unobserved";
  return abandonment.abandoned ? "abandoned" : "pushing";
}

function matchesFilter(entry: CollectionEntry, filter: CollectionFilter): boolean {
  if (filter.category && entry.project.category !== filter.category) return false;
  if (filter.status && statusOf(entry.abandonment) !== filter.status) return false;
  if (filter.freshness?.length && !filter.freshness.includes(entry.freshness.band)) return false;
  if (filter.ai?.length) {
    const ai = (entry.project.ai ?? "").toLowerCase();
    const allowed = filter.ai.map((value) => value.toLowerCase());
    if (!allowed.includes(ai)) return false;
  }
  if (filter.minStars != null) {
    if (entry.stars == null || entry.stars < filter.minStars) return false;
  }
  if (filter.archived != null && Boolean(entry.evidence?.archived) !== filter.archived) return false;
  if (filter.revived != null && entry.revival.revived !== filter.revived) return false;
  if (filter.revivedYear != null) {
    if (!entry.revival.revivedAt) return false;
    const year = new Date(entry.revival.revivedAt).getUTCFullYear();
    if (year !== filter.revivedYear) return false;
  }
  return true;
}

function sortEntries(entries: CollectionEntry[], sort: CollectionSort | undefined): CollectionEntry[] {
  const byName = (a: CollectionEntry, b: CollectionEntry) => a.project.name.localeCompare(b.project.name);
  const byActivity = (a: CollectionEntry, b: CollectionEntry) => {
    if (a.activityMs === null && b.activityMs === null) return byName(a, b);
    if (a.activityMs === null) return 1;
    if (b.activityMs === null) return -1;
    return a.activityMs - b.activityMs || byName(a, b);
  };
  switch (sort) {
    case "stars":
      return [...entries].sort((a, b) => {
        if (a.stars === null && b.stars === null) return byName(a, b);
        if (a.stars === null) return 1;
        if (b.stars === null) return -1;
        return b.stars - a.stars || byName(a, b);
      });
    case "oldest":
      return [...entries].sort(byActivity);
    case "name":
      return [...entries].sort(byName);
    case "newest":
    default:
      return [...entries].sort((a, b) => byActivity(b, a));
  }
}

export function entryFor(
  project: Project,
  checks: ChecksFile,
  now: Date,
): CollectionEntry {
  const key = projectKey(project);
  const evidence = evidenceFor(checks, key);
  const activity = lastActivityFor(project, evidence);
  const activityMs =
    activity && !Number.isNaN(new Date(activity).getTime()) ? new Date(activity).getTime() : null;
  return {
    project,
    key,
    slug: slugFor(key),
    evidence,
    abandonment: deriveAbandonment(evidence, now),
    freshness: deriveFreshness(evidence, now),
    revival: revivalFor(evidence, checks.history, key),
    activity,
    activityMs,
    stars: evidence?.stars ?? null,
  };
}

export function resolveCollection(
  definition: CollectionDefinition,
  projects: Project[],
  checks: ChecksFile,
  now: Date,
): ResolvedCollection {
  const entries = projects
    .map((project) => entryFor(project, checks, now))
    .filter((entry) => matchesFilter(entry, definition.filter));
  const sorted = sortEntries(entries, definition.sort);
  return {
    ...definition,
    total: sorted.length,
    entries: definition.limit ? sorted.slice(0, definition.limit) : sorted,
  };
}

const SORT_LABELS: Record<CollectionSort, string> = {
  stars: "Stars, high to low",
  newest: "Most recently active first",
  oldest: "Longest quiet first",
  name: "By name",
};

export function sortLabel(sort: CollectionSort | undefined): string {
  return SORT_LABELS[sort ?? "newest"];
}

export function collectionRule(definition: CollectionDefinition): string {
  const filter = definition.filter;
  const parts: string[] = [];
  if (filter.category) parts.push(filter.category);
  if (filter.status) {
    parts.push(
      filter.status === "abandoned"
        ? "Abandoned"
        : filter.status === "pushing"
          ? "Still pushing"
          : "Unobserved",
    );
  }
  if (filter.freshness?.length) parts.push(filter.freshness.map((band) => freshnessLabel(band)).join(" or "));
  if (filter.ai?.length) parts.push(`AI: ${filter.ai.join(", ")}`);
  if (filter.minStars != null) parts.push(`At least ${filter.minStars} star${filter.minStars === 1 ? "" : "s"}`);
  if (filter.archived != null) parts.push(filter.archived ? "Repository archived" : "Repository not archived");
  if (filter.revived != null) {
    if (filter.revivedYear != null) parts.push(`Revived in ${filter.revivedYear}`);
    else parts.push(filter.revived ? "Revived" : "Not revived");
  }
  return parts.join(" · ");
}
