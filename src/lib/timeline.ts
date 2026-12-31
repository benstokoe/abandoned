import {
  CATEGORIES,
  deriveAbandonment,
  evidenceFor,
  firstVersionFor,
  lastActivityFor,
  loadChecks,
  loadProjects,
  projectKey,
  revivalFor,
  slugFor,
  type AbandonSignal,
  type Category,
  type ChecksFile,
  type Project,
} from "./model";

export const TIMELINE_KINDS = ["quiet", "revived", "started"] as const;
export type TimelineKind = (typeof TIMELINE_KINDS)[number];

export interface TimelineEvent {
  kind: TimelineKind;
  date: string;
  month: string;
  project: Project;
  key: string;
  slug: string;
  signal?: AbandonSignal;
}

export interface TimelineMonth {
  key: string;
  year: number;
  month: number;
  label: string;
  events: TimelineEvent[];
  counts: Record<TimelineKind, number>;
}

export interface TimelineYear {
  year: number;
  months: TimelineMonth[];
  counts: Record<TimelineKind, number>;
}

export interface TimelineData {
  years: TimelineYear[];
  events: TimelineEvent[];
  counts: Record<TimelineKind, number>;
  totalProjects: number;
  categories: { category: Category; count: number }[];
  earliest: string | null;
  latest: string | null;
  historyStart: string | null;
  historyEnd: string | null;
  generatedAt: string | null;
}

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

function validDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return null;
  return at.toISOString();
}

export function monthKeyFor(iso: string): string {
  return iso.slice(0, 7);
}

export function monthLabelFor(key: string): string {
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7)) - 1;
  return `${MONTH_LONG[month] ?? key} ${year}`;
}

function emptyCounts(): Record<TimelineKind, number> {
  return { quiet: 0, revived: 0, started: 0 };
}

function sortEvents(a: TimelineEvent, b: TimelineEvent): number {
  const order: Record<TimelineKind, number> = { quiet: 0, revived: 1, started: 2 };
  if (a.kind !== b.kind) return order[a.kind] - order[b.kind];
  return (
    new Date(b.date).getTime() - new Date(a.date).getTime() || a.project.name.localeCompare(b.project.name)
  );
}

export function buildTimeline(
  projects: Project[] = loadProjects(),
  checks: ChecksFile = loadChecks(),
  now: Date = new Date(),
): TimelineData {
  const events: TimelineEvent[] = [];
  const push = (project: Project, kind: TimelineKind, date: string | null, signal?: AbandonSignal) => {
    const valid = validDate(date);
    if (!valid) return;
    const key = projectKey(project);
    events.push({
      kind,
      date: valid,
      month: monthKeyFor(valid),
      project,
      key,
      slug: slugFor(key),
      signal,
    });
  };

  for (const project of projects) {
    const key = projectKey(project);
    const evidence = evidenceFor(checks, key);
    const startedAt = firstVersionFor(project, evidence);
    push(project, "started", startedAt);

    const revival = revivalFor(evidence, checks.history, key);
    if (revival.revived) push(project, "revived", revival.revivedAt);

    const abandonment = deriveAbandonment(evidence, now);
    if (abandonment.abandoned) {
      push(project, "quiet", lastActivityFor(project, evidence), abandonment.signals[0]);
    }
  }

  events.sort(sortEvents);

  const monthMap = new Map<string, TimelineEvent[]>();
  for (const event of events) {
    const list = monthMap.get(event.month);
    if (list) list.push(event);
    else monthMap.set(event.month, [event]);
  }

  const yearMap = new Map<number, TimelineMonth[]>();
  for (const [key, list] of monthMap) {
    const year = Number(key.slice(0, 4));
    const month = Number(key.slice(5, 7));
    const counts = emptyCounts();
    for (const event of list) counts[event.kind] += 1;
    const bucket = yearMap.get(year);
    const entry: TimelineMonth = { key, year, month, label: monthLabelFor(key), events: list, counts };
    if (bucket) bucket.push(entry);
    else yearMap.set(year, [entry]);
  }

  const years: TimelineYear[] = [...yearMap.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, months]) => {
      months.sort((a, b) => b.key.localeCompare(a.key));
      const counts = emptyCounts();
      for (const month of months) {
        for (const kind of TIMELINE_KINDS) counts[kind] += month.counts[kind];
      }
      return { year, months, counts };
    });

  const counts = emptyCounts();
  for (const event of events) counts[event.kind] += 1;

  const dates = events.map((event) => event.date).sort();
  const historyDates = (checks.history ?? [])
    .map((row) => row.date)
    .filter((value) => !Number.isNaN(new Date(value).getTime()))
    .sort();

  const present = new Set(events.map((event) => event.project.category));
  const categories = CATEGORIES.filter((category) => present.has(category)).map((category) => ({
    category,
    count: events.filter((event) => event.project.category === category).length,
  }));

  return {
    years,
    events,
    counts,
    totalProjects: projects.length,
    categories,
    earliest: dates[0] ?? null,
    latest: dates[dates.length - 1] ?? null,
    historyStart: historyDates[0] ?? null,
    historyEnd: historyDates[historyDates.length - 1] ?? null,
    generatedAt: checks.generatedAt,
  };
}
