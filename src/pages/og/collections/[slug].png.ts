import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import { loadChecks, loadProjects, formatDate } from "../../../lib/model";
import { loadCollections, resolveCollection, sortLabel } from "../../../lib/collections";
import { collectionOgSvg, type CollectionOgCard } from "../../../lib/og";

const SHORT_ORDER: Record<string, string> = {
  "Stars, high to low": "Stars",
  "Most recently active first": "Newest",
  "Longest quiet first": "Oldest",
  "By name": "Name",
};

export const getStaticPaths: GetStaticPaths = () => {
  const site = process.env.SITE_URL ?? "https://benstokoe.github.io";
  const base = process.env.BASE_PATH ?? import.meta.env.BASE_URL;
  const now = new Date();
  const projects = loadProjects();
  const checks = loadChecks();
  return loadCollections().map((definition) => {
    const collection = resolveCollection(definition, projects, checks, now);
    const count = `${collection.total} project${collection.total === 1 ? "" : "s"}`;
    const label = sortLabel(definition.sort);
    const card: CollectionOgCard = {
      title: definition.title,
      description: definition.description,
      count,
      order: SHORT_ORDER[label] ?? label,
      refreshed: formatDate(checks.generatedAt),
      urlLabel: `${site.replace(/^https?:\/\//, "")}${base}collections/${definition.slug}/`.replace(/\/+/g, "/"),
    };
    return { params: { slug: definition.slug }, props: { card } };
  });
};

export const GET: APIRoute = async ({ props }) => {
  const png = await sharp(Buffer.from(collectionOgSvg(props.card as CollectionOgCard)))
    .png({ compressionLevel: 9 })
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
};
