import type { FreshnessBand } from "./model";

const badgeBase =
  "inline-flex items-center gap-2 rounded-full border px-2 py-1 font-mono text-[0.75rem] tracking-[0.08em] uppercase whitespace-nowrap before:block before:size-[0.42rem] before:flex-none before:rounded-full before:bg-ink-faint before:content-['']";

const badgeTones = {
  abandoned:
    "bg-paper-raised text-accent border-[color-mix(in_srgb,var(--color-accent)_35%,var(--color-rule))] before:bg-accent",
  pushing:
    "bg-paper-raised text-moss border-[color-mix(in_srgb,var(--color-moss)_35%,var(--color-rule))] before:bg-moss",
  revived:
    "text-moss border-[color-mix(in_srgb,var(--color-moss)_35%,var(--color-rule))] bg-[color-mix(in_srgb,var(--color-moss)_8%,var(--color-paper-raised))] before:bg-moss",
  unobserved: "bg-paper-raised border-rule text-amber",
  "very-fresh":
    "text-moss border-[color-mix(in_srgb,var(--color-moss)_35%,var(--color-rule))] bg-[color-mix(in_srgb,var(--color-moss)_8%,var(--color-paper-raised))] before:bg-moss",
  fresh:
    "bg-paper-raised text-moss border-[color-mix(in_srgb,var(--color-moss)_35%,var(--color-rule))] before:bg-moss",
  "getting-on":
    "text-ink-soft border-[color-mix(in_srgb,var(--color-ink-soft)_35%,var(--color-rule))] before:bg-ink-soft",
  cooling:
    "bg-paper-raised text-amber border-[color-mix(in_srgb,var(--color-amber)_35%,var(--color-rule))] before:bg-amber",
  stale:
    "bg-paper-raised text-accent border-[color-mix(in_srgb,var(--color-accent)_35%,var(--color-rule))] before:bg-accent",
  adopt:
    "text-amber border-[color-mix(in_srgb,var(--color-amber)_35%,var(--color-rule))] bg-[color-mix(in_srgb,var(--color-amber)_8%,var(--color-paper-raised))] before:bg-amber",
  adopted:
    "text-moss border-[color-mix(in_srgb,var(--color-moss)_35%,var(--color-rule))] bg-[color-mix(in_srgb,var(--color-moss)_8%,var(--color-paper-raised))] before:bg-moss",
  "no-evidence": "bg-paper-raised border-rule text-ink-faint before:bg-ink-faint",
} as const;

export type BadgeTone = keyof typeof badgeTones;

export function badgeClass(tone: BadgeTone): string {
  return `${badgeBase} ${badgeTones[tone]}`;
}

export function freshnessBadgeClass(band: FreshnessBand): string {
  return badgeClass(band === "unobserved" ? "no-evidence" : band);
}

export function statusBadgeClass(abandonment: { observed: boolean; abandoned: boolean }): string {
  return badgeClass(!abandonment.observed ? "unobserved" : abandonment.abandoned ? "abandoned" : "pushing");
}

export const eyebrow = "font-mono text-[0.75rem] tracking-[0.14em] text-ink-faint uppercase";

export const filterButton =
  "group inline-flex items-center min-h-9 max-sm:min-h-11 rounded-full border border-rule bg-transparent px-3 py-1 font-mono text-[0.75rem] tracking-[0.06em] uppercase tabular-nums text-ink-soft cursor-pointer transition-[background-color,color,border-color,scale] duration-[120ms] enabled:hover:not-aria-pressed:border-ink-faint enabled:hover:not-aria-pressed:text-ink enabled:active:not-aria-pressed:border-ink-faint enabled:active:not-aria-pressed:text-ink enabled:active:not-aria-pressed:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper enabled:aria-pressed:active:bg-[color-mix(in_srgb,var(--color-ink)_88%,var(--color-paper))] motion-safe:enabled:active:scale-[0.96] disabled:opacity-40 disabled:cursor-default";

export const filterCount =
  "ml-1 text-ink-faint group-aria-pressed:text-[color-mix(in_srgb,var(--color-paper)_70%,transparent)]";

export const saveButton =
  "group inline-flex items-center justify-center gap-2 min-h-9 max-sm:min-h-11 px-3 font-mono text-[0.75rem] tracking-[0.06em] uppercase text-ink-soft bg-paper-raised border border-rule rounded-[3px] cursor-pointer whitespace-nowrap transition-[color,border-color,background-color,scale] duration-[120ms] hover:text-ink hover:border-ink-faint active:text-ink active:border-ink-faint active:bg-[color-mix(in_srgb,var(--color-ink)_6%,var(--color-paper-raised))] aria-pressed:text-accent aria-pressed:border-[color-mix(in_srgb,var(--color-accent)_40%,var(--color-rule))] aria-pressed:bg-[color-mix(in_srgb,var(--color-accent)_9%,var(--color-paper-raised))] aria-pressed:hover:text-accent aria-pressed:hover:border-accent motion-safe:active:scale-[0.96]";

export const saveButtonIcon = "w-9 px-0 max-sm:w-11 max-sm:min-w-11";

export const saveIcon =
  "size-4 flex-none fill-none stroke-current stroke-[1.5] [stroke-linejoin:round] [stroke-linecap:round] group-aria-pressed:fill-current";

export const tableWrap =
  "overflow-x-auto rounded-[4px] border border-rule bg-paper-raised max-sm:overflow-visible max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent";

export const table = "w-full border-collapse font-mono text-[0.82rem] tabular-nums max-sm:block";

export const thead = "max-sm:sr-only";

export const tbody = "max-sm:block [&>tr:last-child>td]:border-b-0";

export const tr = "max-sm:mb-3 max-sm:block max-sm:rounded-[4px] max-sm:border max-sm:border-rule max-sm:bg-paper-raised max-sm:px-4 max-sm:py-3 max-sm:last:mb-0";

export const th =
  "border-b border-rule bg-paper px-4 py-3 text-left text-[0.75rem] font-normal tracking-[0.08em] text-ink-faint uppercase whitespace-nowrap";

export const td =
  "border-b border-rule px-4 py-3 text-left whitespace-nowrap max-sm:flex max-sm:items-baseline max-sm:justify-between max-sm:gap-4 max-sm:border-0 max-sm:px-0 max-sm:py-1 max-sm:text-right max-sm:whitespace-normal max-sm:before:flex-none max-sm:before:font-mono max-sm:before:text-[0.75rem] max-sm:before:tracking-[0.08em] max-sm:before:text-ink-faint max-sm:before:uppercase max-sm:before:text-left max-sm:before:content-[attr(data-label)]";

export const tdNum = "text-right";

export const tableWrap720 =
  "overflow-x-auto rounded-[4px] border border-rule bg-paper-raised max-[720px]:overflow-visible max-[720px]:rounded-none max-[720px]:border-0 max-[720px]:bg-transparent";

export const table720 = "w-full border-collapse font-mono text-[0.82rem] tabular-nums max-[720px]:block";

export const thead720 = "max-[720px]:sr-only";

export const tbody720 = "max-[720px]:block [&>tr:last-child>td]:border-b-0";

export const tr720 =
  "transition-colors duration-[120ms] hover:bg-[color-mix(in_srgb,var(--color-ink)_3%,var(--color-paper-raised))] [&[hidden]]:hidden max-[720px]:mb-3 max-[720px]:block max-[720px]:rounded-[4px] max-[720px]:border max-[720px]:border-rule max-[720px]:bg-paper-raised max-[720px]:px-4 max-[720px]:py-3 max-[720px]:last:mb-0";

export const td720 =
  "border-b border-rule px-4 py-3 text-left whitespace-nowrap max-[720px]:flex max-[720px]:items-baseline max-[720px]:justify-between max-[720px]:gap-4 max-[720px]:border-0 max-[720px]:px-0 max-[720px]:py-1 max-[720px]:text-right max-[720px]:whitespace-normal max-[720px]:before:flex-none max-[720px]:before:font-mono max-[720px]:before:text-[0.75rem] max-[720px]:before:tracking-[0.08em] max-[720px]:before:text-ink-faint max-[720px]:before:uppercase max-[720px]:before:text-left max-[720px]:before:content-[attr(data-label)]";
