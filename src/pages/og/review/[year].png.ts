import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import { reviewOgSvg, type ReviewOgCard } from "../../../lib/og";
import { buildReview, loadReviews } from "../../../lib/review";

export const getStaticPaths: GetStaticPaths = () => {
  const site = process.env.SITE_URL ?? "https://benstokoe.github.io";
  const base = process.env.BASE_PATH ?? import.meta.env.BASE_URL;
  return loadReviews().map((file) => {
    const review = buildReview(file);
    const busiest = review.busiest[0];
    const card: ReviewOgCard = {
      year: review.year,
      totalCommits: review.totalCommits.toLocaleString("en-GB"),
      started: review.started.length.toLocaleString("en-GB"),
      wentQuiet: review.quiet.length.toLocaleString("en-GB"),
      busiestName: busiest ? busiest.entry.project.name : "—",
      busiestCommits: busiest ? busiest.commits.toLocaleString("en-GB") : "0",
      urlLabel: `${site.replace(/^https?:\/\//, "")}${base}review/${review.year}/`.replace(/\/+/g, "/"),
    };
    return { params: { year: String(review.year) }, props: { card } };
  });
};

export const GET: APIRoute = async ({ props }) => {
  const png = await sharp(Buffer.from(reviewOgSvg(props.card as ReviewOgCard)))
    .png({ compressionLevel: 9 })
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
};
