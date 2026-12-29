import type { APIRoute } from "astro";
import { buildFeedItems } from "../lib/feed";

export const GET: APIRoute = ({ site }) => {
  const siteUrl = (site ?? new URL("https://benstokoe.github.io")).toString().replace(/\/$/, "");
  const base = import.meta.env.BASE_URL;
  const items = buildFeedItems(siteUrl, base);

  const feed = {
    version: "https://jsonfeed.org/version/1.1",
    title: "Abandoned",
    home_page_url: `${siteUrl}${base}`,
    feed_url: `${siteUrl}${base}feed.json`,
    description:
      "A museum of vibe-coded things their owners stopped pushing. Newly added and newly abandoned or changed projects, newest first.",
    language: "en",
    items: items.map((item) => ({
      id: item.id,
      url: item.url,
      title: item.title,
      content_text: item.summary,
      date_published: item.date,
      tags: item.tags,
    })),
  };

  return new Response(JSON.stringify(feed, null, 2), {
    headers: { "Content-Type": "application/feed+json; charset=utf-8" },
  });
};
