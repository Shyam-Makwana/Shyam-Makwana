// Rebuilds the profile card SVGs with fresh GitHub stats.
import { readFile, writeFile } from "node:fs/promises";

const USER = "Shyam-Makwana";
const TOKEN = process.env.GITHUB_TOKEN;

async function gql(query) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

async function stats() {
  const d = await gql(`{ user(login: "${USER}") {
    createdAt
    followers { totalCount }
    contributionsCollection { contributionCalendar { totalContributions } }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      nodes { stargazerCount primaryLanguage { name } }
    }
  } }`);
  const u = d.user;
  const count = {};
  for (const r of u.repositories.nodes) {
    const n = r.primaryLanguage?.name;
    if (n && !["HTML", "CSS", "Jupyter Notebook", "Dockerfile", "Astro"].includes(n)) count[n] = (count[n] || 0) + 1;
  }
  const langs = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return {
    repos: u.repositories.totalCount,
    stars: u.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0),
    followers: u.followers.totalCount,
    contributions: u.contributionsCollection.contributionCalendar.totalContributions,
    langs,
  };
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function card(s, theme) {
  const c = theme === "dark"
    ? { bg: "#0d1117", border: "#30363d", key: "#ffa657", val: "#e6edf3", dim: "#7d8590", ok: "#3fb950", art: "#d2a8ff", prompt: "#79c0ff" }
    : { bg: "#ffffff", border: "#d0d7de", key: "#bc4c00", val: "#1f2328", dim: "#656d76", ok: "#1a7f37", art: "#8250df", prompt: "#0969da" };
  const rows = [
    ["", `<tspan fill="${c.prompt}">shyam</tspan><tspan fill="${c.dim}">@</tspan><tspan fill="${c.prompt}">makwana</tspan>`],
    ["", `<tspan fill="${c.dim}">────────────────────────────────────</tspan>`],
    ["Role", "Full stack engineer at Bolster AI"],
    ["Focus", "Phishing and brand abuse detection"],
    ["Edu", "MS Computer Science, Indiana University"],
    ["Stack", "TypeScript, React, NestJS, Rust, Python"],
    ["", ""],
    ["Repos", `${s.repos} public, ${s.stars} stars, ${s.followers} followers`],
    ["Commits", `${s.contributions.toLocaleString("en-US")} contributions in the last year`],
    ["Langs", s.langs.slice(0, 3).map(([n, k]) => `${n} (${k})`).join(", ")],
    ["Contact", "hello@shyammakwana.com"],
    ["", ""],
    ["", `<tspan fill="${c.prompt}">~</tspan> <tspan fill="${c.dim}">$</tspan> <tspan class="cursor">█</tspan>`],
  ];
  const glyphs = [
    "01111 1000001",
    "10000 1100011",
    "10000 1010101",
    "01110 1001001",
    "00001 1000001",
    "00001 1000001",
    "11110 1000001",
  ];
  const cell = 16;
  const pixels = glyphs.flatMap((row, y) => [...row].map((v, x) => v === "1"
    ? `<rect class="px" x="${32 + x * cell}" y="${44 + y * cell}" width="${cell - 3}" height="${cell - 3}" rx="3" fill="${c.art}" style="animation-delay:${((x + y) * 0.04).toFixed(2)}s"/>`
    : "")).join("");
  const motto = ["# ship small", "# ship often", "# keep it simple"];
  const lh = 22, top = 52, w = 860, h = top + rows.length * lh + 18;
  const lines = rows.map(([k, v], i) => {
    const y = top + i * lh;
    const body = k
      ? `<tspan fill="${c.key}">${esc(k)}</tspan><tspan fill="${c.dim}">: </tspan><tspan fill="${c.val}">${v.startsWith("<tspan") || v.includes("<tspan") ? v : esc(v)}</tspan>`
      : v;
    return `<text x="330" y="${y}" class="row" style="animation-delay:${(0.08 * i).toFixed(2)}s">${body}</text>`;
  }).join("\n  ");
  const artLines = pixels + motto.map((l, i) => `<text x="32" y="${200 + i * lh}" fill="${c.dim}">${esc(l)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Shyam Makwana profile card">
  <style>
    text { font: 15px ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace; white-space: pre; }
    .px { opacity: 0; animation: in .3s ease-out forwards; }
    .row { opacity: 0; animation: in .4s ease-out forwards; }
    .cursor { fill: ${c.ok}; animation: blink 1s step-end infinite; }
    @keyframes in { to { opacity: 1; } }
    @keyframes blink { 50% { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .row, .px { animation: none; opacity: 1; } .cursor { animation: none; } }
  </style>
  <rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="10" fill="${c.bg}" stroke="${c.border}"/>
  <circle cx="20" cy="18" r="5" fill="#ff5f57"/><circle cx="38" cy="18" r="5" fill="#febc2e"/><circle cx="56" cy="18" r="5" fill="#28c840"/>
  <text x="${w / 2}" y="22" fill="${c.dim}" text-anchor="middle" style="font-size:12px">updated ${new Date().toISOString().slice(0, 10)}</text>
  ${artLines}
  ${lines}
</svg>
`;
}

const s = await stats();
await writeFile("assets/card-dark.svg", card(s, "dark"));
await writeFile("assets/card-light.svg", card(s, "light"));
console.log(s);
