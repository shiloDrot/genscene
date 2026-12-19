// Tokens, time and price of the Claude Code work in this repo, per request and
// per video. Used by `npm run work` (scripts/work-report.mjs) and the
// dashboard's Stats tab.
//
// Reads Claude Code's local session logs (~/.claude/projects/<this repo>/*.jsonl,
// including subagent logs). Nothing is sent anywhere.
//
// A "request" is one prompt you typed, plus everything Claude did until your
// next prompt. A request counts toward a video when its tool calls changed
// src/<id>/, public/screens/<id>/, public/vo/<id>/, dist/<id>.*, or ran a
// command with `-- <id>`.
//
// Every request is priced two ways, with the same token counts:
//   - `cost`: at Anthropic API list prices for the Claude model that ran it.
//   - `astra`: what the same tokens would cost at OpenAI's list price for
//     GPT-6.2 Astra (the ChatGPT API model), for comparison. The two use
//     different tokenizers, so this is an estimate, not a quote.
// On a Claude or ChatGPT subscription you are not billed per token.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// ---- Prices, USD per million tokens -----------------------------------------
// Check when updating:
//   https://platform.claude.com/docs/en/about-claude/pricing
//   https://developers.openai.com/api/docs/pricing
export const PRICES_AS_OF = "2026-11";

// Anthropic first-party API. Cache writes cost 1.25x input (5-minute TTL) or
// 2x input (1-hour TTL). Cache reads differ per model; `cacheRead` overrides
// the default 0.1x input. Fast mode (`usage.speed === "fast"`) costs 2x.
const PRICES = {
  "claude-fable-5-2": { input: 8, output: 40, cacheRead: 0.2 },
  "claude-mythos-5-2": { input: 8, output: 40, cacheRead: 0.2 },
  "claude-fable-5-1": { input: 10, output: 50, cacheRead: 0.25 },
  "claude-mythos-5-1": { input: 10, output: 50, cacheRead: 0.25 },
  "claude-fable-5": { input: 10, output: 50, cacheRead: 1 },
  "claude-mythos-5": { input: 10, output: 50, cacheRead: 1 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-opus-5": { input: 5, output: 25 },
  "claude-opus-4-8": { input: 5, output: 25 },
  "claude-opus-4-7": { input: 5, output: 25 },
  "claude-opus-4-6": { input: 5, output: 25 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-sonnet-5": { input: 2, output: 10 },
  "claude-sonnet-4-6": { input: 3, output: 15 },
  // Haiku 5.5: prompts over 100K tokens cost $0.50 / $2.50.
  "claude-haiku-5-5": { input: 0.1, output: 0.5, long: { over: 100_000, input: 0.5, output: 2.5 } },
  "claude-haiku-4-5": { input: 1, output: 5 },
};

// OpenAI API, standard tier. Claude's 5-minute cache write is priced as
// OpenAI's 30-minute write, the 1-hour write as the 12-hour write. Prompts over
// 272K input tokens use the long-context prices.
export const COMPARE = {
  name: "GPT-6.2 Astra",
  model: "gpt-6.2-astra",
  short: { input: 8, cached: 0.4, write30m: 10, write12h: 20, output: 40 },
  long: { over: 272_000, input: 16, cached: 0.8, write30m: 20, write12h: 40, output: 60 },
};

function priceFor(model) {
  if (PRICES[model]) return PRICES[model];
  // Tolerate dated or suffixed ids, e.g. "claude-opus-5-5[1m]".
  const key = Object.keys(PRICES)
    .sort((a, b) => b.length - a.length)
    .find((k) => model.startsWith(k));
  return key ? PRICES[key] : null;
}

const promptTokens = (u) => u.input + u.write5m + u.write1h + u.read;

function claudeCost(model, u, speed) {
  const p0 = priceFor(model);
  if (!p0) return null;
  const p = p0.long && promptTokens(u) > p0.long.over ? { ...p0, ...p0.long } : p0;
  const read = p.cacheRead ?? p.input * 0.1;
  const usd = (u.input * p.input + u.write5m * p.input * 1.25 + u.write1h * p.input * 2 + u.read * read + u.output * p.output) / 1e6;
  return speed === "fast" ? usd * 2 : usd;
}

function astraCost(u) {
  const p = promptTokens(u) > COMPARE.long.over ? COMPARE.long : COMPARE.short;
  return (u.input * p.input + u.write5m * p.write30m + u.write1h * p.write12h + u.read * p.cached + u.output * p.output) / 1e6;
}

// ---- Which videos a tool call worked on --------------------------------------
// Only work counts, not looking: reading another video's files to learn from
// them doesn't attribute the request to that video.
const EDIT_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);
const SHELL_TOOLS = new Set(["Bash", "PowerShell"]);
const WORK_COMMAND =
  /^\s*(mkdir|cp|mv|rm|tee|touch|New-Item|Copy-Item|Move-Item|Remove-Item|Set-Content|Out-File|git\s+(mv|rm))|npm\s+run\s+(voice|capture|publish|shots|still)\b|node\s+scripts\/(tts-kokoro|capture|publish|shots|still)\.mjs|(^|[^=>-])>>?\s*[^\s&=>]/;

function matcher(videoIds) {
  function videosIn(text, { commandArg = false } = {}) {
    const found = new Set();
    const t = text.replace(/\\\\/g, "/").replace(/\\/g, "/");
    for (const id of videoIds) {
      const e = id.replace(/[-]/g, "\\-");
      const re = new RegExp(`((src|videos)/${e}/|public/(screens|vo)/${e}/|dist/${e}\\.` + (commandArg ? `|--\\s+${e}(\\s|$|"|')` : "") + ")");
      if (re.test(t)) found.add(id);
    }
    return found;
  }
  return (tool) => {
    const input = tool.input ?? {};
    if (EDIT_TOOLS.has(tool.name)) return videosIn(String(input.file_path ?? input.notebook_path ?? ""));
    if (SHELL_TOOLS.has(tool.name)) {
      const found = new Set();
      for (const part of String(input.command ?? "").split(/&&|\|\||;|\n|\|/)) {
        if (WORK_COMMAND.test(part)) for (const id of videosIn(part, { commandArg: true })) found.add(id);
      }
      return found;
    }
    return new Set();
  };
}

// ---- Reading the logs --------------------------------------------------------
export const logDirFor = (repo) => path.join(os.homedir(), ".claude", "projects", path.resolve(repo).replace(/[^a-zA-Z0-9]/g, "-"));

function jsonlFiles(dir) {
  const out = [];
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, d.name);
    if (d.isDirectory() && d.name !== "memory") out.push(...jsonlFiles(p));
    else if (d.isFile() && d.name.endsWith(".jsonl")) out.push(p);
  }
  return out;
}

function isHumanPrompt(x) {
  if (x.type !== "user" || x.isSidechain || x.isMeta) return false;
  if (x.origin?.kind) return x.origin.kind === "human";
  const c = x.message?.content;
  if (typeof c === "string") return !c.startsWith("<");
  return Array.isArray(c) && c.some((b) => b.type === "text") && !c.some((b) => b.type === "tool_result");
}

function promptText(x) {
  const c = x.message.content;
  const s = typeof c === "string" ? c : c.filter((b) => b.type === "text").map((b) => b.text).join(" ");
  return s.replace(/\s+/g, " ").trim();
}

const ACTIVE_GAP_MS = 5 * 60 * 1000; // gaps longer than this count as waiting, not working
export const zeroUsage = () => ({ input: 0, write5m: 0, write1h: 0, read: 0, output: 0 });
function addUsage(a, b) {
  for (const k of Object.keys(a)) a[k] += b[k];
  return a;
}

/**
 * @param {{ repo?: string, logDir?: string, id?: string | null, since?: Date | null }} o
 * @returns the requests (oldest first), totals per video and overall, or
 *   `{ missing: logDir }` when this repo has no Claude Code logs.
 */
export function workReport({ repo = process.cwd(), logDir = null, id = null, since = null } = {}) {
  const dir = logDir ?? logDirFor(repo);
  const meta = { pricesAsOf: PRICES_AS_OF, compare: { name: COMPARE.name, model: COMPARE.model } };
  if (!fs.existsSync(dir)) return { ...meta, missing: dir, requests: [], perVideo: {}, total: totalOf([]), unknownModels: [] };

  // Video ids = folders in videos/ and src/ that have a voiceover.json.
  const videoIds = ["videos", "src"].flatMap((top) =>
    fs.existsSync(path.join(repo, top))
      ? fs
          .readdirSync(path.join(repo, top), { withFileTypes: true })
          .filter((d) => d.isDirectory() && fs.existsSync(path.join(repo, top, d.name, "voiceover.json")))
          .map((d) => d.name)
      : [],
  );
  const videosTouchedBy = matcher(videoIds);

  const entries = [];
  for (const file of jsonlFiles(dir)) {
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      if (!line.trim()) continue;
      try {
        const x = JSON.parse(line);
        if (x.timestamp && x.sessionId && (x.type === "user" || x.type === "assistant")) entries.push(x);
      } catch {
        // a line being written right now; skip it
      }
    }
  }
  entries.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const current = new Map(); // sessionId -> request
  const requests = [];
  for (const x of entries) {
    if (isHumanPrompt(x)) {
      const r = { session: x.sessionId, start: x.timestamp, end: x.timestamp, prompt: promptText(x), messages: new Map(), videos: new Set(), lastTs: Date.parse(x.timestamp), activeMs: 0 };
      current.set(x.sessionId, r);
      requests.push(r);
      continue;
    }
    const r = current.get(x.sessionId);
    if (!r) continue; // log lines before the first prompt (e.g. a resumed summary)
    const t = Date.parse(x.timestamp);
    r.activeMs += Math.min(Math.max(t - r.lastTs, 0), ACTIVE_GAP_MS);
    r.lastTs = Math.max(r.lastTs, t);
    if (x.timestamp > r.end) r.end = x.timestamp;

    if (x.type === "assistant" && x.message?.usage && x.message.model !== "<synthetic>") {
      const u = x.message.usage;
      // One API response is logged as several lines (one per content block),
      // each repeating the usage; keep the last one.
      r.messages.set(x.message.id ?? x.uuid, {
        model: x.message.model,
        speed: u.speed,
        usage: {
          input: u.input_tokens ?? 0,
          write5m: u.cache_creation?.ephemeral_5m_input_tokens ?? (u.cache_creation ? 0 : u.cache_creation_input_tokens ?? 0),
          write1h: u.cache_creation?.ephemeral_1h_input_tokens ?? 0,
          read: u.cache_read_input_tokens ?? 0,
          output: u.output_tokens ?? 0,
        },
      });
      for (const b of x.message.content ?? []) {
        if (b.type === "tool_use") for (const v of videosTouchedBy(b)) r.videos.add(v);
      }
    }
  }

  const unknownModels = new Set();
  const rows = requests
    .map((r) => {
      const usage = zeroUsage();
      let cost = 0;
      let astra = 0;
      let priced = true;
      const models = new Set();
      for (const m of r.messages.values()) {
        addUsage(usage, m.usage);
        models.add(m.model);
        astra += astraCost(m.usage);
        const c = claudeCost(m.model, m.usage, m.speed);
        if (c === null) {
          priced = false;
          unknownModels.add(m.model);
        } else cost += c;
      }
      return {
        session: r.session,
        start: r.start,
        end: r.end,
        wallMs: Date.parse(r.end) - Date.parse(r.start),
        activeMs: r.activeMs,
        prompt: r.prompt,
        videos: [...r.videos].sort(),
        models: [...models],
        apiCalls: r.messages.size,
        usage,
        cost,
        astra,
        priced,
      };
    })
    .filter((r) => r.apiCalls > 0)
    .filter((r) => !since || new Date(r.start) >= since)
    .filter((r) => !id || r.videos.includes(id));

  const perVideo = {};
  for (const v of id ? [id] : [...new Set(rows.flatMap((r) => r.videos))].sort()) perVideo[v] = totalOf(rows.filter((r) => r.videos.includes(v)));
  return { ...meta, requests: rows, perVideo, total: totalOf(rows), unknownModels: [...unknownModels] };
}

function totalOf(list) {
  const t = { requests: list.length, wallMs: 0, activeMs: 0, apiCalls: 0, usage: zeroUsage(), cost: 0, astra: 0 };
  for (const r of list) {
    t.wallMs += r.wallMs;
    t.activeMs += r.activeMs;
    t.apiCalls += r.apiCalls;
    addUsage(t.usage, r.usage);
    t.cost += r.cost;
    t.astra += r.astra;
  }
  return t;
}
