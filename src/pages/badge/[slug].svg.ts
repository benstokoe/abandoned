import type { APIRoute, GetStaticPaths } from "astro";
import { loadProjects, projectKey, slugFor } from "../../lib/model";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export const getStaticPaths: GetStaticPaths = () =>
  loadProjects().map((project) => ({
    params: { slug: slugFor(projectKey(project)) },
    props: { name: project.name },
  }));

export const GET: APIRoute = ({ props }) => {
  const name = escapeXml(String(props.name ?? "Project"));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="204" height="36" viewBox="0 0 204 36" role="img" aria-label="Listed on Abandoned">
  <title>${name} — Listed on Abandoned</title>
  <rect x="0.5" y="0.5" width="203" height="35" rx="4" fill="#f4f1e9" stroke="#d8d2c4"/>
  <rect x="8.5" y="8.5" width="19" height="19" rx="3" fill="none" stroke="#1d1c18" stroke-width="1.5"/>
  <text x="18" y="23" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="14" font-style="italic" fill="#1d1c18">A</text>
  <text x="36" y="23" font-family="Georgia, 'Times New Roman', serif" font-size="14.5" font-style="italic" fill="#1d1c18">Listed on Abandoned</text>
</svg>
`;
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8" },
  });
};
