const PAPER = "#f4f1e9";
const INK = "#1d1c18";
const INK_SOFT = "#4c483f";
const INK_FAINT = "#6b6558";
const RULE = "#d8d2c4";

export interface OgCard {
  name: string;
  category: string;
  note?: string | null;
  status: string;
  statusColor: string;
  freshness: string;
  freshnessColor: string;
  lastPush: string;
  stars: string;
  outFor: string;
  urlLabel: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrap(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxChars || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const last = kept[maxLines - 1];
    kept[maxLines - 1] = `${last.slice(0, Math.max(0, last.length - 1)).replace(/[\s,.;:]+$/, "")}…`;
    return kept;
  }
  return lines;
}

function pill(label: string, color: string, x: number, y: number): { svg: string; width: number } {
  const text = label.toUpperCase();
  const width = Math.round(text.length * 10.6 + 52);
  const height = 38;
  const svg = `<g>
    <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="19" fill="#fbf9f4" stroke="${color}" stroke-opacity="0.55" stroke-width="1.5"/>
    <circle cx="${x + 19}" cy="${y + height / 2}" r="4" fill="${color}"/>
    <text x="${x + 34}" y="${y + 25}" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="15" letter-spacing="1.4" fill="${color}">${escapeXml(text)}</text>
  </g>`;
  return { svg, width };
}

export function ogSvg(card: OgCard): string {
  const nameLines = wrap(card.name, 26, 2);
  const nameSize = nameLines.length > 1 ? 68 : 80;
  const nameLead = nameLines.length > 1 ? 76 : 88;
  const nameBase = 222;
  const nameSvg = nameLines
    .map(
      (line, i) =>
        `<text x="84" y="${nameBase + i * nameLead}" font-family="'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'DejaVu Serif', serif" font-size="${nameSize}" fill="${INK}">${escapeXml(line)}</text>`,
    )
    .join("\n  ");

  const noteLines = card.note ? wrap(card.note, 68, 2) : [];
  const noteBase = nameBase + (nameLines.length - 1) * nameLead + 58;
  const noteSvg = noteLines
    .map(
      (line, i) =>
        `<text x="84" y="${noteBase + i * 36}" font-family="Helvetica, Arial, 'DejaVu Sans', sans-serif" font-size="25" fill="${INK_SOFT}">${escapeXml(line)}</text>`,
    )
    .join("\n  ");

  const badgeY = noteBase + Math.max(0, noteLines.length - 1) * 36 + 30;
  const statusPill = pill(card.status, card.statusColor, 84, badgeY);
  const freshnessPill = pill(card.freshness, card.freshnessColor, 84 + statusPill.width + 12, badgeY);

  const facts = [
    ["Last push", card.lastPush],
    ["Stars", card.stars],
    ["Out for", card.outFor],
    ["Category", card.category],
  ];
  const factsSvg = facts
    .map(([label, value], i) => {
      const x = 84 + i * 258;
      return `<text x="${x}" y="524" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="13" letter-spacing="1.6" fill="${INK_FAINT}">${escapeXml(label.toUpperCase())}</text>
    <text x="${x}" y="558" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="22" fill="${INK}">${escapeXml(value)}</text>`;
    })
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="50%" cy="-10%" r="80%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.65"/>
      <stop offset="70%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="${PAPER}"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="28" y="28" width="1144" height="574" rx="5" fill="none" stroke="${RULE}" stroke-width="1.5"/>
  <text x="84" y="92" font-family="'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'DejaVu Serif', serif" font-size="34" font-style="italic" fill="${INK}">Abandoned</text>
  <text x="1116" y="90" text-anchor="end" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="14" letter-spacing="2.4" fill="${INK_FAINT}">PROJECT RECORD · ${escapeXml(card.category.toUpperCase())}</text>
  <line x1="84" y1="118" x2="1116" y2="118" stroke="${RULE}" stroke-width="1.5"/>
  ${nameSvg}
  ${noteSvg}
  ${statusPill.svg}
  ${freshnessPill.svg}
  <line x1="84" y1="496" x2="1116" y2="496" stroke="${RULE}" stroke-width="1.5"/>
  ${factsSvg}
  <text x="84" y="592" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="12" letter-spacing="1.8" fill="${INK_FAINT}">EVIDENCE, NOT A VERDICT</text>
  <text x="1116" y="592" text-anchor="end" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="13" fill="${INK_FAINT}">${escapeXml(card.urlLabel)}</text>
</svg>
`;
}

export interface ReviewOgCard {
  year: number;
  totalCommits: string;
  started: string;
  wentQuiet: string;
  busiestName: string;
  busiestCommits: string;
  urlLabel: string;
}

export function reviewOgSvg(card: ReviewOgCard): string {
  const title = String(card.year);
  const busiestLines = wrap(card.busiestName, 18, 1);
  const facts = [
    ["Commits in year", card.totalCommits],
    ["Started in year", card.started],
    ["Went quiet", card.wentQuiet],
    ["Busiest project", busiestLines[0] ?? "—"],
  ];
  const factsSvg = facts
    .map(([label, value], i) => {
      const x = 84 + i * 268;
      return `<text x="${x}" y="524" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="13" letter-spacing="1.6" fill="${INK_FAINT}">${escapeXml(label.toUpperCase())}</text>
    <text x="${x}" y="558" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="21" fill="${INK}">${escapeXml(value)}</text>`;
    })
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="50%" cy="-10%" r="80%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.65"/>
      <stop offset="70%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="${PAPER}"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="28" y="28" width="1144" height="574" rx="5" fill="none" stroke="${RULE}" stroke-width="1.5"/>
  <text x="84" y="92" font-family="'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'DejaVu Serif', serif" font-size="34" font-style="italic" fill="${INK}">Abandoned</text>
  <text x="1116" y="90" text-anchor="end" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="14" letter-spacing="2.4" fill="${INK_FAINT}">YEAR IN REVIEW</text>
  <line x1="84" y1="118" x2="1116" y2="118" stroke="${RULE}" stroke-width="1.5"/>
  <text x="84" y="322" font-family="'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'DejaVu Serif', serif" font-size="190" fill="${INK}" letter-spacing="-4">${escapeXml(title)}</text>
  <text x="552" y="256" font-family="'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'DejaVu Serif', serif" font-size="46" font-style="italic" fill="${INK_SOFT}">The collection,</text>
  <text x="552" y="312" font-family="'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'DejaVu Serif', serif" font-size="46" font-style="italic" fill="${INK_SOFT}">counted.</text>
  <text x="84" y="392" font-family="Helvetica, Arial, 'DejaVu Sans', sans-serif" font-size="25" fill="${INK_SOFT}">${escapeXml(card.busiestCommits)} commits from the busiest project, ${escapeXml(busiestLines[0] ?? "")}.</text>
  <line x1="84" y1="496" x2="1116" y2="496" stroke="${RULE}" stroke-width="1.5"/>
  ${factsSvg}
  <text x="84" y="592" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="12" letter-spacing="1.8" fill="${INK_FAINT}">EVIDENCE, NOT A VERDICT</text>
  <text x="1116" y="592" text-anchor="end" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="13" fill="${INK_FAINT}">${escapeXml(card.urlLabel)}</text>
</svg>
`;
}

export interface CollectionOgCard {
  title: string;
  description: string;
  count: string;
  order: string;
  refreshed: string;
  urlLabel: string;
}

export function collectionOgSvg(card: CollectionOgCard): string {
  const titleLines = wrap(card.title, 24, 2);
  const titleSize = titleLines.length > 1 ? 74 : 96;
  const titleLead = titleLines.length > 1 ? 82 : 104;
  const titleBase = 244;
  const titleSvg = titleLines
    .map(
      (line, i) =>
        `<text x="84" y="${titleBase + i * titleLead}" font-family="'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'DejaVu Serif', serif" font-size="${titleSize}" fill="${INK}">${escapeXml(line)}</text>`,
    )
    .join("\n  ");

  const descBase = titleBase + (titleLines.length - 1) * titleLead + 58;
  const descLines = wrap(card.description, 62, 2);
  const descSvg = descLines
    .map(
      (line, i) =>
        `<text x="84" y="${descBase + i * 36}" font-family="Helvetica, Arial, 'DejaVu Sans', sans-serif" font-size="24" fill="${INK_SOFT}">${escapeXml(line)}</text>`,
    )
    .join("\n  ");

  const facts = [
    ["Projects", card.count],
    ["Order", card.order],
    ["Refreshed", card.refreshed],
  ];
  const factsSvg = facts
    .map(([label, value], i) => {
      const x = 84 + i * 350;
      return `<text x="${x}" y="524" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="13" letter-spacing="1.6" fill="${INK_FAINT}">${escapeXml(label.toUpperCase())}</text>
    <text x="${x}" y="558" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="21" fill="${INK}">${escapeXml(value)}</text>`;
    })
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="50%" cy="-10%" r="80%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.65"/>
      <stop offset="70%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="${PAPER}"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="28" y="28" width="1144" height="574" rx="5" fill="none" stroke="${RULE}" stroke-width="1.5"/>
  <text x="84" y="92" font-family="'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'DejaVu Serif', serif" font-size="34" font-style="italic" fill="${INK}">Abandoned</text>
  <text x="1116" y="90" text-anchor="end" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="14" letter-spacing="2.4" fill="${INK_FAINT}">CURATED COLLECTION</text>
  <line x1="84" y1="118" x2="1116" y2="118" stroke="${RULE}" stroke-width="1.5"/>
  ${titleSvg}
  ${descSvg}
  <line x1="84" y1="496" x2="1116" y2="496" stroke="${RULE}" stroke-width="1.5"/>
  ${factsSvg}
  <text x="84" y="592" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="12" letter-spacing="1.8" fill="${INK_FAINT}">EVIDENCE, NOT A VERDICT</text>
  <text x="1116" y="592" text-anchor="end" font-family="Menlo, Consolas, 'DejaVu Sans Mono', monospace" font-size="13" fill="${INK_FAINT}">${escapeXml(card.urlLabel)}</text>
</svg>
`;
}
