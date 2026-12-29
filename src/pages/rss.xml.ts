import type { APIRoute } from "astro";
import { buildFeedItems, xmlEscape } from "../lib/feed";
import { loadChecks } from "../lib/model";

export const GET: APIRoute = ({ site }) => {
  const siteUrl = (site ?? new URL("https://benstokoe.github.io")).toString().replace(/\/$/, "");
  const base = import.meta.env.BASE_URL;
  const items = buildFeedItems(siteUrl, base);
  const checks = loadChecks();
  const lastBuild = checks.generatedAt ?? items[0]?.date ?? new Date().toISOString();
  const feedUrl = `${siteUrl}${base}rss.xml`;

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Abandoned</title>
    <link>${xmlEscape(`${siteUrl}${base}`)}</link>
    <description>A museum of vibe-coded things their owners stopped pushing. Newly added and newly abandoned or changed projects, newest first.</description>
    <language>en</language>
    <lastBuildDate>${new Date(lastBuild).toUTCString()}</lastBuildDate>
    <atom:link href="${xmlEscape(feedUrl)}" rel="self" type="application/rss+xml" />
${items
  .map(
    (item) => `    <item>
      <title>${xmlEscape(item.title)}</title>
      <link>${xmlEscape(item.url)}</link>
      <guid isPermaLink="false">${xmlEscape(item.id)}</guid>
      <pubDate>${new Date(item.date).toUTCString()}</pubDate>
      <category>${xmlEscape(item.category)}</category>
      <description>${xmlEscape(item.summary)}</description>
    </item>`,
  )
  .join("\n")}
  </channel>
</rss>
`;

  return new Response(body, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
};
