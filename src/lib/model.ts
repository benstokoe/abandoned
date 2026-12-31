import { readFileSync } from "node:fs";
import path from "node:path";

export const CATEGORIES = ["Browsers", "Agents", "Games", "Tools", "Sites"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Project {
  name: string;
  repo?: string;
  url?: string | null;
  category: Category;
  added: string;
  note?: string;
  maker?: string;
  contributors?: number | null;
  engine?: string;
  languages?: string;
  platforms?: string;
  status?: string;
  arcLike?: number | null;
  released?: string | null;
  updated?: string | null;
  openSource?: string;
  ai?: string;
  bloat?: string;
  bloatItems?: string[];
  successors?: string[];
  adopted?: boolean;
  upForAdoption?: boolean;
  adoptionNote?: string;
  adoptionSource?: string;
}

export interface LiveEvidence {
  url: string;
  ok: boolean;
  status: number | null;
  error?: string;
  tlsExpiresAt: string | null;
  checkedAt: string;
  lastAlive: string | null;
  firstArchived?: string | null;
  lastArchived?: string | null;
  waybackCheckedAt?: string | null;
}

export interface ProjectEvidence {
  lastPush: string | null;
  lastCommit?: string | null;
  lastUpdate?: string | null;
  archived: boolean;
  stars: number | null;
  contributors?: number | null;
  latestVersion?: string | null;
  createdAt?: string | null;
  live: LiveEvidence | null;
  revived?: boolean;
  revivedAt?: string | null;
}

export interface SnapshotEntry {
  lastPush: string | null;
  lastCommit?: string | null;
  lastUpdate?: string | null;
  archived: boolean;
  stars: number | null;
  contributors?: number | null;
  latestVersion?: string | null;
  urlOk: boolean | null;
  urlStatus: number | null;
}

export interface HistoryEntry {
  date: string;
  projects: Record<string, SnapshotEntry>;
}

export interface ChecksFile {
  generatedAt: string | null;
  projects: Record<string, ProjectEvidence>;
  history: HistoryEntry[];
}

export type AbandonSignal = "archived" | "stale" | "url-down";

export interface Abandonment {
  abandoned: boolean;
  observed: boolean;
  signals: AbandonSignal[];
  daysSincePush: number | null;
}

export const FRESH_BANDS = ["very-fresh", "fresh", "getting-on", "cooling", "stale"] as const;
export type FreshnessBand = (typeof FRESH_BANDS)[number] | "unobserved";

export interface Freshness {
  band: FreshnessBand;
  observed: boolean;
  daysSinceActivity: number | null;
}

export const LEADERBOARD_WINDOWS = ["day", "week", "month", "year"] as const;
export type LeaderboardWindow = (typeof LEADERBOARD_WINDOWS)[number];

export interface ActivityEntry {
  day: number | null;
  week: number | null;
  month: number | null;
  year: number | null;
}

export interface ActivityFile {
  generatedAt: string | null;
  projects: Record<string, ActivityEntry>;
}

export const ABANDONED_WINDOWS = ["1w", "2w", "1m", "3m", "6m", "1y"] as const;
export type AbandonedWindow = (typeof ABANDONED_WINDOWS)[number];
export const DEFAULT_ABANDONED_WINDOW: AbandonedWindow = "3m";
export const ABANDONED_WINDOW_DAYS: Record<AbandonedWindow, number> = {
  "1w": 7,
  "2w": 14,
  "1m": 30,
  "3m": 90,
  "6m": 180,
  "1y": 365,
};
export const ABANDONED_WINDOW_LABELS: Record<AbandonedWindow, string> = {
  "1w": "1 week",
  "2w": "2 weeks",
  "1m": "1 month",
  "3m": "3 months",
  "6m": "6 months",
  "1y": "1 year",
};

export function abandonedWindow(value: string | null | undefined): AbandonedWindow {
  return ABANDONED_WINDOWS.includes(value as AbandonedWindow)
    ? (value as AbandonedWindow)
    : DEFAULT_ABANDONED_WINDOW;
}

const STALE_DAYS = ABANDONED_WINDOW_DAYS[DEFAULT_ABANDONED_WINDOW];
const dataRoot = path.resolve(process.cwd(), "data");

function readData<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(path.join(dataRoot, file), "utf8")) as T;
  } catch {
    return fallback;
  }
}

export function slugFor(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function projectKey(project: Project): string {
  return project.repo ?? slugFor(project.name);
}

export function loadProjects(): Project[] {
  const data = readData<{ projects: Project[] }>("projects.json", { projects: [] });
  return data.projects ?? [];
}

export function loadChecks(): ChecksFile {
  return readData<ChecksFile>("checks.json", { generatedAt: null, projects: {}, history: [] });
}

export function loadActivity(): ActivityFile {
  return readData<ActivityFile>("activity.json", { generatedAt: null, projects: {} });
}

export function evidenceFor(checks: ChecksFile, key: string): ProjectEvidence | undefined {
  return checks.projects[key];
}

export function activityFor(activity: ActivityFile, key: string): ActivityEntry | undefined {
  return activity.projects[key];
}

export function staleCutoff(now: Date): Date {
  return new Date(now.getTime() - STALE_DAYS * 86_400_000);
}

export function freshnessBandForDays(days: number): Exclude<FreshnessBand, "unobserved"> {
  if (days <= 7) return "very-fresh";
  if (days <= 30) return "fresh";
  if (days <= 90) return "getting-on";
  if (days <= 180) return "cooling";
  return "stale";
}

export function deriveFreshness(evidence: ProjectEvidence | undefined, now = new Date()): Freshness {
  const lastActivity = evidence?.lastPush ?? evidence?.lastUpdate ?? null;
  if (!evidence || !lastActivity) {
    return { band: "unobserved", observed: false, daysSinceActivity: null };
  }
  const at = new Date(lastActivity);
  if (Number.isNaN(at.getTime())) {
    return { band: "unobserved", observed: false, daysSinceActivity: null };
  }
  const days = Math.max(0, Math.floor((now.getTime() - at.getTime()) / 86_400_000));
  return { band: freshnessBandForDays(days), observed: true, daysSinceActivity: days };
}

export function freshnessLabel(band: FreshnessBand): string {
  switch (band) {
    case "very-fresh":
      return "Very fresh";
    case "fresh":
      return "Fresh";
    case "getting-on":
      return "Getting on";
    case "cooling":
      return "Cooling";
    case "stale":
      return "Stale";
    case "unobserved":
      return "Unobserved";
  }
}

export function freshnessBadgeClass(band: FreshnessBand): string {
  return band === "unobserved" ? "badge--no-evidence" : `badge--${band}`;
}

export function freshnessHint(band: FreshnessBand): string {
  switch (band) {
    case "very-fresh":
      return "Last activity 7 days ago or less";
    case "fresh":
      return "Last activity 8–30 days ago";
    case "getting-on":
      return "Last activity 31–90 days ago";
    case "cooling":
      return "Last activity 91–180 days ago";
    case "stale":
      return "Last activity more than 180 days ago";
    case "unobserved":
      return "No evidence recorded yet";
  }
}

export function deriveAbandonment(
  evidence: ProjectEvidence | undefined,
  now = new Date(),
  window: AbandonedWindow = DEFAULT_ABANDONED_WINDOW,
): Abandonment {
  if (!evidence) {
    return { abandoned: false, observed: false, signals: [], daysSincePush: null };
  }
  const signals: AbandonSignal[] = [];
  const freshness = deriveFreshness(evidence, now);
  if (freshness.daysSinceActivity !== null && freshness.daysSinceActivity > ABANDONED_WINDOW_DAYS[window]) {
    signals.push("stale");
  }
  if (evidence.archived) signals.push("archived");
  if (evidence.live && evidence.live.ok === false) signals.push("url-down");
  return {
    abandoned: signals.length > 0,
    observed: true,
    signals,
    daysSincePush: freshness.daysSinceActivity,
  };
}

export function signalLabel(signal: AbandonSignal, window: AbandonedWindow = DEFAULT_ABANDONED_WINDOW): string {
  switch (signal) {
    case "archived":
      return "Repository archived";
    case "stale":
      return `No update in ${ABANDONED_WINDOW_LABELS[window]}`;
    case "url-down":
      return "Live URL is down";
  }
}

export function statusLabel(a: Abandonment): string {
  if (!a.observed) return "Unobserved";
  return a.abandoned ? "Abandoned" : "Still pushing";
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function formatArchived(value: boolean | null | undefined): string {
  if (value == null) return "—";
  return value ? "Yes" : "No";
}

export function formatLiveState(
  state: { ok: boolean | null; status: number | null; error?: string } | null,
  hasUrl: boolean,
): string {
  if (!state) return hasUrl ? "Not checked yet" : "No live URL on record";
  if (state.ok === null) return "—";
  if (state.ok) return `Answering (HTTP ${state.status ?? "—"})`;
  return state.status ? `Down (HTTP ${state.status})` : `Down (${state.error ?? "no response"})`;
}

export type AdoptionState = "adopted" | "looking" | null;

export function adoptionState(project: Project): AdoptionState {
  if (project.adopted) return "adopted";
  if (project.upForAdoption) return "looking";
  return null;
}

export interface SuccessorRef {
  name: string;
  slug: string | null;
}

export function successorsFor(project: Project, projects: Project[]): SuccessorRef[] {
  return (project.successors ?? []).map((name) => {
    const match = projects.find((p) => p.name.toLowerCase() === name.toLowerCase());
    return { name: match?.name ?? name, slug: match ? slugFor(projectKey(match)) : null };
  });
}

export interface SiblingRef {
  project: Project;
  slug: string;
  freshness: Freshness;
}

export function siblingsFor(
  project: Project,
  projects: Project[],
  checks: ChecksFile,
  limit = 3,
  now = new Date(),
): SiblingRef[] {
  const selfKey = projectKey(project);
  const self = deriveFreshness(evidenceFor(checks, selfKey), now);
  const successorNames = new Set((project.successors ?? []).map((n) => n.toLowerCase()));
  return projects
    .filter(
      (candidate) =>
        candidate.category === project.category &&
        projectKey(candidate) !== selfKey &&
        !successorNames.has(candidate.name.toLowerCase()),
    )
    .map((candidate) => {
      const key = projectKey(candidate);
      return {
        project: candidate,
        slug: slugFor(key),
        freshness: deriveFreshness(evidenceFor(checks, key), now),
      };
    })
    .sort((a, b) => {
      const distance = (ref: SiblingRef) => {
        if (self.daysSinceActivity === null || ref.freshness.daysSinceActivity === null) return Infinity;
        return Math.abs(ref.freshness.daysSinceActivity - self.daysSinceActivity);
      };
      const da = distance(a);
      const db = distance(b);
      if (da !== db) return da - db;
      return a.project.name.localeCompare(b.project.name);
    })
    .slice(0, limit);
}

export function lastActivityFor(project: Project, evidence: ProjectEvidence | undefined): string | null {
  return evidence?.lastPush ?? evidence?.lastUpdate ?? project.updated ?? null;
}

export function firstVersionFor(project: Project, evidence: ProjectEvidence | undefined): string | null {
  return evidence?.createdAt ?? project.released ?? null;
}

export function contributorsFor(project: Project, evidence: ProjectEvidence | undefined): number | null {
  return evidence?.contributors ?? project.contributors ?? null;
}

export function formatAge(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const days = Math.floor((now.getTime() - d.getTime()) / 86_400_000);
  if (days < 0) return "—";
  if (days === 0) return "today";
  if (days < 30) return `${days} day${days === 1 ? "" : "s"}`;
  const months = Math.floor(days / 30.44);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"}`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return rest ? `${years}y ${rest}mo` : `${years} year${years === 1 ? "" : "s"}`;
}

export function timeAgo(iso: string | null | undefined, now = new Date()): string {
  const age = formatAge(iso, now);
  if (age === "—") return "—";
  return age === "today" ? "today" : `${age} ago`;
}

const ENGINE_LABELS: Record<string, string> = {
  chromium: "Chromium",
  webkit: "WebKit",
  gecko: "Gecko",
  mixed: "Mixed",
};

export function engineLabel(engine: string | null | undefined): string | null {
  if (!engine) return null;
  return ENGINE_LABELS[engine.toLowerCase()] ?? engine;
}

const LANGUAGE_LABELS: Record<string, string> = {
  cpp: "C++",
  objc: "Objective-C",
  csharp: "C#",
  javascript: "JavaScript",
  typescript: "TypeScript",
  swift: "Swift",
  rust: "Rust",
  kotlin: "Kotlin",
  dart: "Dart",
  zig: "Zig",
  python: "Python",
  java: "Java",
  go: "Go",
};

export function languagesLabel(languages: string | null | undefined): string | null {
  if (!languages) return null;
  const labels = languages
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => LANGUAGE_LABELS[token.toLowerCase()] ?? token);
  return labels.length ? labels.join(", ") : null;
}

const PLATFORM_LABELS: Record<string, string> = {
  mac: "macOS",
  ios: "iOS",
  ipados: "iPadOS",
  "mac-intel": "Intel Mac",
  windows: "Windows",
  "windows-arm": "Windows on Arm",
  linux: "Linux",
  android: "Android",
};

export function platformsLabel(platforms: string | null | undefined, max?: number): string | null {
  if (!platforms) return null;
  const labels = platforms
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => PLATFORM_LABELS[token.toLowerCase()] ?? token);
  if (!labels.length) return null;
  if (max && labels.length > max) {
    return `${labels.slice(0, max).join(", ")} +${labels.length - max}`;
  }
  return labels.join(", ");
}

export function telemetryFlag(project: Project): string | null {
  const items = Array.isArray(project.bloatItems) ? project.bloatItems : [];
  const item = items.find((value) => /telemetry/i.test(value));
  if (!item) return null;
  const detail = item.replace(/^telemetry\s*/i, "").trim();
  return detail ? detail.charAt(0).toUpperCase() + detail.slice(1) : "Yes";
}

export function bloatItemsFor(project: Project): string[] {
  const items = Array.isArray(project.bloatItems) ? project.bloatItems : [];
  return items.filter((value) => !/telemetry/i.test(value));
}

export interface Revival {
  revived: boolean;
  revivedAt: string | null;
}

export function revivalFromHistory(history: HistoryEntry[] | undefined, key: string): Revival {
  const rows = (history ?? [])
    .filter((h) => h.projects?.[key]?.lastPush)
    .sort((a, b) => a.date.localeCompare(b.date));
  let stalePush: string | null = null;
  let revivedAt: string | null = null;
  for (const row of rows) {
    const push = row.projects[key].lastPush as string;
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

export function revivalFor(
  evidence: ProjectEvidence | undefined,
  history: HistoryEntry[] | undefined,
  key: string,
): Revival {
  if (evidence?.revived && evidence.revivedAt) return { revived: true, revivedAt: evidence.revivedAt };
  return revivalFromHistory(history, key);
}
