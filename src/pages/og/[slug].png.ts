import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import {
  deriveAbandonment,
  deriveFreshness,
  evidenceFor,
  firstVersionFor,
  formatAge,
  formatDate,
  freshnessLabel,
  loadChecks,
  loadProjects,
  projectKey,
  slugFor,
  statusLabel,
  type FreshnessBand,
} from "../../lib/model";
import { ogSvg, type OgCard } from "../../lib/og";

const STATUS_COLORS: Record<string, string> = {
  Abandoned: "#7a2e2e",
  "Still pushing": "#3f5a3a",
  Unobserved: "#8a5a1c",
};

const FRESHNESS_COLORS: Record<FreshnessBand, string> = {
  "very-fresh": "#3f5a3a",
  fresh: "#3f5a3a",
  "getting-on": "#4c483f",
  cooling: "#8a5a1c",
  stale: "#7a2e2e",
  unobserved: "#6b6558",
};

export const getStaticPaths: GetStaticPaths = () => {
  const now = new Date();
  const checks = loadChecks();
  const site = process.env.SITE_URL ?? "https://benstokoe.github.io";
  const base = process.env.BASE_PATH ?? import.meta.env.BASE_URL;
  const urlLabel = `${site.replace(/^https?:\/\//, "")}${base}`.replace(/\/+$/, "");
  return loadProjects().map((project) => {
    const key = projectKey(project);
    const evidence = evidenceFor(checks, key);
    const abandonment = deriveAbandonment(evidence, now);
    const freshness = deriveFreshness(evidence, now);
    const status = statusLabel(abandonment);
    const card: OgCard = {
      name: project.name,
      category: project.category,
      note: project.note,
      status,
      statusColor: STATUS_COLORS[status] ?? "#6b6558",
      freshness: freshnessLabel(freshness.band),
      freshnessColor: FRESHNESS_COLORS[freshness.band],
      lastPush: formatDate(evidence?.lastPush ?? evidence?.lastUpdate ?? project.updated),
      stars: evidence?.stars != null ? evidence.stars.toLocaleString("en-GB") : "—",
      outFor: formatAge(firstVersionFor(project, evidence), now),
      urlLabel,
    };
    return { params: { slug: slugFor(key) }, props: { card } };
  });
};

export const GET: APIRoute = async ({ props }) => {
  const png = await sharp(Buffer.from(ogSvg(props.card as OgCard))).png({ compressionLevel: 9 }).toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
};
