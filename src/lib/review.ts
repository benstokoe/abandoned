import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  ABANDONED_WINDOW_DAYS,
  CATEGORIES,
  DEFAULT_ABANDONED_WINDOW,
  deriveAbandonment,
  deriveFreshness,
  evidenceFor,
  firstVersionFor,
  lastActivityFor,
  loadChecks,
  loadProjects,
  projectKey,
  slugFor,
  type Abandonment,
  type Category,
  type ChecksFile,
  type Freshness,
  type Project,
  type ProjectEvidence,
} from "./model";

export interface ReviewCommit {
  total: number;
  months: number[];
}

export interface ReviewFile {
  year: number;
  collectedAt: string;
  since: string;
  until: string;
  source: string;
  months: string[];
  commits: Record<string, ReviewCommit>;
  unmeasured: Record<string, string>;
}

export interface ReviewEntry {
  project: Project;
  key: string;
  slug: string;
  evidence: ProjectEvidence | undefined;
  abandonment: Abandonment;
  freshness: Freshness;
  lastActivity: string | null;
  startedAt: string | null;
  stars: number | null;
}

export interface ReviewMonth {
  key: string;
  label: string;
  short: string;
  count: number;
}

export interface BusyProject {
  entry: ReviewEntry;
  commits: number;
  share: number;
}

export interface SilentProject {
  entry: ReviewEntry;
  days: number;
}

export interface ReviewYear {
  file: ReviewFile;
  year: number;
  asOf: Date;
  months: ReviewMonth[];
  totalCommits: number;
  peakMonth: ReviewMonth | null;
  measuredRepos: number;
  unmeasuredRepos: number;
  unmeasured: { repo: string; projectName: string; reason: string }[];
  zeroCommitRepos: number;
  repoLess: number;
  totalProjects: number;
  entries: ReviewEntry[];
  started: ReviewEntry[];
  startedByCategory: { category: Category; count: number }[];
  newcomers: ReviewEntry[];
  quiet: ReviewEntry[];
  proudStillPushing: number;
  busiest: BusyProject[];
  silent: SilentProject[];
}

const dataRoot = path.resolve(process.cwd(), "data");

export function loadReviews(): ReviewFile[] {
  let files: string[] = [];
  try {
    files = readdirSync(dataRoot).filter((f) => /^review-\d{4}\.json$/.test(f));
  } catch {
    files = [];
  }
  return files
    .map((file) => JSON.parse(readFileSync(path.join(dataRoot, file), "utf8")) as ReviewFile)
    .filter((review) => Number.isInteger(review.year))
    .sort((a, b) => b.year - a.year);
}

export function loadReview(year: number): ReviewFile | null {
  return loadReviews().find((review) => review.year === year) ?? null;
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function monthLabel(index: number): string {
  return MONTH_LONG[index] ?? "";
}

export function bucketFor(value: string | null | undefined): string | null {
  if (!value) return null;
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return null;
  return `${at.getUTCFullYear()}`;
}

function yearEndFor(year: number): Date {
  return new Date(Date.UTC(year, 11, 31, 23, 59, 59));
}

export function buildReview(
  file: ReviewFile,
  projects: Project[] = loadProjects(),
  checks: ChecksFile = loadChecks(),
): ReviewYear {
  const year = file.year;
  const asOf = yearEndFor(year);
  const entries: ReviewEntry[] = projects.map((project) => {
    const key = projectKey(project);
    const evidence = evidenceFor(checks, key);
    return {
      project,
      key,
      slug: slugFor(key),
      evidence,
      abandonment: deriveAbandonment(evidence, asOf),
      freshness: deriveFreshness(evidence, asOf),
      lastActivity: lastActivityFor(project, evidence),
      startedAt: firstVersionFor(project, evidence),
      stars: evidence?.stars ?? null,
    };
  });

  const months: ReviewMonth[] = (file.months ?? []).map((key, i) => {
    const count = Object.values(file.commits ?? {}).reduce((sum, commit) => sum + (commit.months?.[i] ?? 0), 0);
    return {
      key,
      label: monthLabel(Number(key.slice(5, 7)) - 1),
      short: MONTH_SHORT[Number(key.slice(5, 7)) - 1] ?? key,
      count,
    };
  });
  const totalCommits = months.reduce((sum, month) => sum + month.count, 0);
  const peakMonth = months.reduce<ReviewMonth | null>(
    (best, month) => (best === null || month.count > best.count ? month : best),
    null,
  );

  const byRepo = new Map(entries.filter((entry) => entry.project.repo).map((entry) => [entry.project.repo as string, entry]));
  const unmeasuredList = Object.entries(file.unmeasured ?? {})
    .map(([repo, reason]) => ({ repo, projectName: byRepo.get(repo)?.project.name ?? repo, reason }))
    .sort((a, b) => a.projectName.localeCompare(b.projectName));
  const busiest: BusyProject[] = Object.entries(file.commits ?? {})
    .filter(([, commit]) => commit.total > 0)
    .sort((a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0]))
    .map(([repo, commit]) => {
      const entry = byRepo.get(repo);
      if (!entry) return null;
      return { entry, commits: commit.total, share: totalCommits ? commit.total / totalCommits : 0 };
    })
    .filter((value): value is BusyProject => value !== null)
    .slice(0, 10);

  const commitTotals = Object.values(file.commits ?? {});
  const measuredRepos = commitTotals.length;
  const zeroCommitRepos = commitTotals.filter((commit) => commit.total === 0).length;
  const unmeasuredRepos = Object.keys(file.unmeasured ?? {}).length;
  const repoLess = entries.filter((entry) => !entry.project.repo).length;

  const started = entries
    .filter((entry) => bucketFor(entry.startedAt) === String(year))
    .sort(
      (a, b) =>
        new Date(a.startedAt ?? 0).getTime() - new Date(b.startedAt ?? 0).getTime() ||
        a.project.name.localeCompare(b.project.name),
    );
  const startedByCategory = CATEGORIES.map((category) => ({
    category,
    count: started.filter((entry) => entry.project.category === category).length,
  }));

  const newcomers = started
    .filter((entry) => entry.stars !== null)
    .sort(
      (a, b) =>
        (b.stars ?? 0) - (a.stars ?? 0) ||
        new Date(a.startedAt ?? 0).getTime() - new Date(b.startedAt ?? 0).getTime() ||
        a.project.name.localeCompare(b.project.name),
    )
    .slice(0, 10);

  const quiet = entries
    .filter((entry) => {
      const last = entry.lastActivity;
      if (!last || bucketFor(last) !== String(year)) return false;
      const age = Math.floor((asOf.getTime() - new Date(last).getTime()) / 86_400_000);
      return entry.evidence?.archived === true || age > ABANDONED_WINDOW_DAYS[DEFAULT_ABANDONED_WINDOW];
    })
    .sort((a, b) => (b.freshness.daysSinceActivity ?? 0) - (a.freshness.daysSinceActivity ?? 0));

  const silent = entries
    .filter((entry) => entry.lastActivity && !Number.isNaN(new Date(entry.lastActivity).getTime()))
    .map((entry) => ({
      entry,
      days: Math.max(0, Math.floor((asOf.getTime() - new Date(entry.lastActivity as string).getTime()) / 86_400_000)),
    }))
    .sort((a, b) => b.days - a.days || a.entry.project.name.localeCompare(b.entry.project.name))
    .slice(0, 10);

  const proudStillPushing = entries.filter(
    (entry) => entry.abandonment.observed && !entry.abandonment.abandoned,
  ).length;

  return {
    file,
    year,
    asOf,
    months,
    totalCommits,
    peakMonth,
    measuredRepos,
    unmeasuredRepos,
    unmeasured: unmeasuredList,
    zeroCommitRepos,
    repoLess,
    totalProjects: entries.length,
    entries,
    started,
    startedByCategory,
    newcomers,
    quiet,
    proudStillPushing,
    busiest,
    silent,
  };
}
