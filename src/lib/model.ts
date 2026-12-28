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
}

export interface LiveEvidence {
  url: string;
  ok: boolean;
  status: number | null;
  error?: string;
  tlsExpiresAt: string | null;
  checkedAt: string;
  lastAlive: string | null;
}

export interface ProjectEvidence {
  lastPush: string | null;
  lastUpdate?: string | null;
  archived: boolean;
  stars: number | null;
  contributors?: number | null;
  latestVersion?: string | null;
  createdAt?: string | null;
  live: LiveEvidence | null;
}

export interface SnapshotEntry {
  lastPush: string | null;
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

const STALE_MONTHS = 6;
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

export function evidenceFor(checks: ChecksFile, key: string): ProjectEvidence | undefined {
  return checks.projects[key];
}

export function staleCutoff(now: Date): Date {
  const d = new Date(now);
  d.setMonth(d.getMonth() - STALE_MONTHS);
  return d;
}

export function deriveAbandonment(evidence: ProjectEvidence | undefined, now = new Date()): Abandonment {
  if (!evidence) {
    return { abandoned: false, observed: false, signals: [], daysSincePush: null };
  }
  const signals: AbandonSignal[] = [];
  let daysSincePush: number | null = null;
  const lastActivity = evidence.lastPush ?? evidence.lastUpdate ?? null;
  if (lastActivity) {
    const pushed = new Date(lastActivity);
    daysSincePush = Math.floor((now.getTime() - pushed.getTime()) / 86_400_000);
    if (pushed < staleCutoff(now)) signals.push("stale");
  }
  if (evidence.archived) signals.push("archived");
  if (evidence.live && evidence.live.ok === false) signals.push("url-down");
  return {
    abandoned: signals.length > 0,
    observed: true,
    signals,
    daysSincePush,
  };
}

export function signalLabel(signal: AbandonSignal): string {
  switch (signal) {
    case "archived":
      return "Repository archived";
    case "stale":
      return "No update in six months";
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
