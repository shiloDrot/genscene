// Work report: how long each request to Claude Code took in this repo, how many
// tokens it used, and what it would have cost at Anthropic API list prices -
// and, for comparison, at OpenAI's price for GPT-6.2 Astra (ChatGPT's API model).
//
//   npm run work                       every request, then totals per video
//   npm run work -- getting-started    only requests that touched that video
//   npm run work -- --since 2026-11-01 --json
//   npm run work -- --md out/work-report.md
//
// The counting and the prices live in scripts/lib/work.mjs (the dashboard's
// Stats tab uses the same numbers). Nothing is sent anywhere.

import fs from "node:fs";
import path from "node:path";
import { COMPARE, PRICES_AS_OF, workReport } from "./lib/work.mjs";

// ---- Arguments ---------------------------------------------------------------
const args = process.argv.slice(2);
const opt = { id: null, since: null, json: false, md: null, dir: null };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--since") opt.since = new Date(args[++i]);
  else if (a === "--json") opt.json = true;
  else if (a === "--md") opt.md = args[++i];
  else if (a === "--dir") opt.dir = args[++i];
  else if (a === "--help" || a === "-h") {
    console.log(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n\nimport")[0]);
    process.exit(0);
  } else if (!a.startsWith("--")) opt.id = a;
  else throw new Error(`Unknown option ${a}`);
}

const report = workReport({ repo: process.cwd(), logDir: opt.dir, id: opt.id, since: opt.since });
if (report.missing) {
  console.error(`No Claude Code logs found for this repo (looked in ${report.missing}).`);
  process.exit(1);
}
const { requests: rows, perVideo, total } = report;
const unknownModels = new Set(report.unknownModels);

// ---- Output ------------------------------------------------------------------
const fmtTime = (ms) => {
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m ${String(s % 60).padStart(2, "0")}s`;
};
const fmtTok = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));
const fmtUsd = (n) => `$${n.toFixed(2)}`;
const inTok = (u) => u.input + u.write5m + u.write1h + u.read;
const local = (iso) => {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

if (opt.json) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

function table(header, body, align) {
  const all = [header, ...body];
  const w = header.map((_, i) => Math.max(...all.map((r) => String(r[i]).length)));
  const line = (r) => r.map((c, i) => (align[i] === "r" ? String(c).padStart(w[i]) : String(c).padEnd(w[i]))).join("  ");
  return [line(header), w.map((n) => "-".repeat(n)).join("  "), ...body.map(line)].join("\n");
}
function mdTable(header, body, align) {
  const sep = align.map((a) => (a === "r" ? "---:" : "---"));
  return [header, sep, ...body].map((r) => `| ${r.map((c) => String(c).replace(/\|/g, "\\|")).join(" | ")} |`).join("\n");
}

const reqHeader = ["When", "Time", "Active", "Calls", "Input", "Cached", "Output", "Claude API", "Astra API", "Videos", "Request"];
const reqAlign = ["l", "r", "r", "r", "r", "r", "r", "r", "r", "l", "l"];
const reqBody = rows.map((r) => [
  local(r.start),
  fmtTime(r.wallMs),
  fmtTime(r.activeMs),
  r.apiCalls,
  fmtTok(inTok(r.usage)),
  `${Math.round((100 * r.usage.read) / Math.max(inTok(r.usage), 1))}%`,
  fmtTok(r.usage.output),
  r.priced ? fmtUsd(r.cost) : `${fmtUsd(r.cost)}*`,
  fmtUsd(r.astra),
  r.videos.join(", ") || "-",
  clip(r.prompt, 60),
]);

const sumHeader = ["Video", "Requests", "Time", "Active", "Input", "Output", "Claude API", "Astra API"];
const sumAlign = ["l", "r", "r", "r", "r", "r", "r", "r"];
const sumRow = (name, t) => [name, t.requests, fmtTime(t.wallMs), fmtTime(t.activeMs), fmtTok(inTok(t.usage)), fmtTok(t.usage.output), fmtUsd(t.cost), fmtUsd(t.astra)];
const sumBody = [...Object.entries(perVideo).map(([id, t]) => sumRow(id, t)), sumRow("All requests", total)];

const notes = [
  `"Time" is from your prompt to Claude's last step; "Active" leaves out gaps over 5 minutes (waiting for you).`,
  `"Input" includes cached tokens; "Cached" is the share read from the prompt cache.`,
  `"Claude API" is an estimate at Anthropic API list prices (${PRICES_AS_OF}); "Astra API" prices the same tokens at OpenAI's list price for ${COMPARE.name} (the tokenizers differ, so it is approximate). On a subscription you are not billed per token.`,
  `A request that touched several videos counts toward each of them.`,
];
if (unknownModels.size) notes.push(`* No price for: ${[...unknownModels].join(", ")}. Add it to PRICES in scripts/lib/work.mjs.`);

const title = opt.id ? `Work on ${opt.id}` : "Work in this repo";
if (opt.md) {
  const md = [
    `# ${title}`,
    "",
    `Generated ${local(new Date().toISOString())}.`,
    "",
    "## Per video",
    "",
    mdTable(sumHeader, sumBody, sumAlign),
    "",
    "## Requests",
    "",
    mdTable(reqHeader, reqBody, reqAlign),
    "",
    ...notes.map((n) => `- ${n}`),
    "",
  ].join("\n");
  fs.mkdirSync(path.dirname(path.resolve(opt.md)), { recursive: true });
  fs.writeFileSync(opt.md, md);
  console.log(`Wrote ${opt.md}`);
} else {
  console.log(`\n${title}\n`);
  if (!rows.length) console.log("No requests found.");
  else {
    console.log(table(reqHeader, reqBody, reqAlign));
    console.log("\n" + table(sumHeader, sumBody, sumAlign));
  }
  console.log("\n" + notes.map((n) => `- ${n}`).join("\n") + "\n");
}
