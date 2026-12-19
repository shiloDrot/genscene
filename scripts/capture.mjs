// Screenshots of a real website or web app, for use in a video - plus the
// on-screen position of the elements you want to point at, so callouts,
// the cursor and the camera can land on the real buttons.
//
//   node scripts/capture.mjs <video-id>                 # every capture in videos/<id>/captures.json
//   node scripts/capture.mjs <video-id> --only search   # one of them
//   node scripts/capture.mjs --url https://example.com --name example [--width 1600 --height 900]
//   node scripts/capture.mjs --readme path/to/README.md --name readme [--id <video-id>]
//
// Writes videos/<id>/screens/<name>.png and <name>.json:
//   { "url", "width", "height", "marks": { "<mark>": { "x", "y", "w", "h" } } }
// in CSS pixels of the page. Also writes out/screens/<id>/<name>.elements.txt:
// every visible heading, link, button, field and image on the page, with a
// selector that matches it once and its position - read that to choose
// "marks" and "actions" without looking at the screenshot. (out/ is not
// committed: the list can contain whatever text the page shows.) In a scene, `placeCapture(meta, rect)` maps
// those to stage pixels (src/shared/screen/captured.ts).
//
// captures.json is a list of:
//   {
//     "name": "search",                       // file name
//     "url": "https://your-site.example/",    // also http://localhost:3000, or a path relative to the repo (keeps ?query and #hash)
//     "width": 1600, "height": 900,           // viewport, CSS px (default 1600x900)
//     "scale": 2,                             // device pixel ratio - 2 keeps zoomed shots sharp (default 2)
//     "fullPage": false,                      // whole scrollable page instead of the viewport
//     "colorScheme": "light",                 // or "dark"
//     "hide": [".cookie-banner"],             // elements to hide (visibility: hidden)
//     "css": "body { caret-color: transparent }",
//     "actions": [                            // run in order before the shot
//       { "click": "text=Sign in" },
//       { "fill": ["#email", "demo@example.com"] },
//       { "fill": ["#password", "${DEMO_PASSWORD}"] },   // ${VAR} = environment variable, keep secrets out of files
//       { "press": "Enter" },
//       { "waitFor": ".dashboard" },
//       { "hover": "#menu" },
//       { "drag": [".card", "#done"] },        // drag the first element and drop it on the second
//       { "scroll": 600 },
//       { "scrollTo": "#usage" },               // scroll until this element is at the top
//       { "wait": 500 }
//     ],
//     "marks": { "searchBox": "input[type=search]", "cta": "text=Get started" }
//   }
//
// Or, instead of "url", "readme": a Markdown file (repo-relative path,
// absolute path or http(s) URL) drawn the way GitHub shows a README, with
// ids on every heading (#install), section (#section-install) and code block
// (#code-1) - see scripts/lib/readme.mjs. A README capture defaults to
// 1200 x 645 and "fullPage": true, so the text stays readable and a scene can
// scroll it; "title" sets the file name in its header bar.
//   { "name": "readme", "readme": "README.md", "marks": { "install": "#section-install" } }
//
// Selectors are Playwright selectors (CSS, "text=...", "role=button[name=...]").
// The browser is the same one the renderer uses (scripts/lib/browser.mjs).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { findChrome } from "./lib/browser.mjs";
import { loadReadme, readmeHtml } from "./lib/readme.mjs";
import { screensDir, shown, videoDir } from "./lib/paths.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

let id;
let captures;
if (flag("url") || flag("readme")) {
  id = flag("id", "misc");
  const readme = flag("readme");
  captures = [
    {
      name: flag("name", readme ? "readme" : "capture"),
      ...(readme ? { readme } : { url: flag("url") }),
      width: Number(flag("width", readme ? "1200" : "1600")),
      height: Number(flag("height", readme ? "645" : "900")),
      fullPage: readme ? !args.includes("--viewport") : args.includes("--full-page"),
    },
  ];
} else {
  id = args.find((a) => !a.startsWith("--") && !args[args.indexOf(a) - 1]?.startsWith("--"));
  if (!id) {
    console.error("usage: node scripts/capture.mjs <video-id> [--only <name>]\n       node scripts/capture.mjs --url <url> --name <name> [--width 1600 --height 900 --full-page]\n       node scripts/capture.mjs --readme <file-or-url> --name <name> [--id <video-id>] [--width 1200 --height 645 --viewport]");
    process.exit(1);
  }
  const file = path.join(videoDir(id), "captures.json");
  captures = JSON.parse(fs.readFileSync(file, "utf8"));
  const only = flag("only");
  if (only) captures = captures.filter((c) => c.name === only);
}

// Desktop apps ("app" entries) are driven by scripts/capture-desktop.ps1, one
// session per entry that has "app.launch"; the entries after it (with "app":
// { "session": ... } or no "launch") continue in the same running app.
const appEntries = captures.filter((c) => c.app);
captures = captures.filter((c) => !c.app);

const outDir = screensDir(id);
fs.mkdirSync(outDir, { recursive: true });
const listDir = path.join(root, "out", "screens", id);
fs.mkdirSync(listDir, { recursive: true });

// Runs in the page: visible things a narration might point at.
function pageElements() {
  const ROLE_OF = { A: "link", BUTTON: "button", SELECT: "combobox", TEXTAREA: "textbox", IMG: "img", H1: "heading", H2: "heading", H3: "heading", H4: "heading", NAV: "navigation", LABEL: "label", MAIN: "main", ASIDE: "complementary", HEADER: "banner", FOOTER: "contentinfo", FORM: "form", SECTION: "region", ARTICLE: "article", DIALOG: "dialog" };
  const INPUT_ROLE = { checkbox: "checkbox", radio: "radio", search: "searchbox", submit: "button", button: "button", reset: "button", range: "slider" };
  const clean = (t) => (t ?? "").replace(/\s+/g, " ").trim();
  const out = [];
  const seen = new Set();
  const sel = "a[href], button, input:not([type=hidden]), select, textarea, img[alt], h1, h2, h3, h4, label, [role=button], [role=link], [role=tab], [role=menuitem], [role=checkbox], [role=switch], [role=option], [role=searchbox], [role=textbox], [role=combobox], [role=dialog], [data-testid], nav, main, aside, header, footer, form, section, article, dialog, [id]";
  const AREA = new Set(["navigation", "main", "complementary", "banner", "contentinfo", "form", "region", "article", "dialog"]);
  for (const el of document.querySelectorAll(sel)) {
    if (seen.has(el)) continue;
    seen.add(el);
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width < 2 || r.height < 2 || cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
    if (r.bottom < 0 || r.right < 0 || r.left > innerWidth || r.top > document.documentElement.scrollHeight) continue;
    let role = el.getAttribute("role") || (el.tagName === "INPUT" ? INPUT_ROLE[el.type] || "textbox" : ROLE_OF[el.tagName] || "");
    // Any other element is listed only as an area with an id, big enough to point at.
    if (!role) {
      if (!el.id || r.width < 40 || r.height < 20) continue;
      role = "area";
    }
    const isArea = role === "area" || AREA.has(role);
    const labelled = el.getAttribute("aria-labelledby");
    const forLabel = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null;
    const name = clean(
      el.getAttribute("aria-label") ||
        (labelled && labelled.split(" ").map((i) => document.getElementById(i)?.textContent).join(" ")) ||
        forLabel?.textContent ||
        (el.tagName === "IMG" ? el.alt : "") ||
        // Never a field's value: it can be a password or other text typed by a "fill" action.
        (["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) ? el.placeholder || el.title : isArea ? el.querySelector("h1,h2,h3,h4,legend")?.textContent : el.textContent) ||
        el.title,
    ).slice(0, 60);
    const id = el.id && /^[A-Za-z][\w-]*$/.test(el.id) && !/\d{3,}/.test(el.id) ? el.id : "";
    out.push({ role, name, id, testid: el.getAttribute("data-testid") || "", tag: el.tagName.toLowerCase(), x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height });
  }
  return out;
}

/** A selector for `e` that matches exactly one visible element, or the best one with >> nth=. */
async function selectorFor(page, e) {
  const q = (s) => JSON.stringify(s);
  const candidates = [
    e.id && `#${e.id}`,
    e.testid && `[data-testid=${q(e.testid)}]`,
    e.name && `role=${e.role}[name=${q(e.name)}]`,
    e.name && e.name.length <= 40 && `text=${q(e.name)}`,
    e.name && `${e.tag}:has-text(${q(e.name)})`,
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      if ((await page.locator(c).count()) === 1) return c;
    } catch {}
  }
  return candidates[0] ? `${candidates[0]} >> nth=0` : e.tag;
}

async function writeElementList(page, c, file) {
  const els = await page.evaluate(pageElements);
  const rows = [];
  for (const e of els.slice(0, 250)) rows.push([e.role, e.name ? JSON.stringify(e.name) : "-", await selectorFor(page, e), [e.x, e.y, e.w, e.h].map(Math.round).join(",")]);
  const widths = [10, 34, 44];
  const line = (r) => r.map((v, i) => (i < widths.length ? String(v).padEnd(widths[i]) : v)).join(" ");
  const title = await page.title();
  const text = [
    `# ${c.name} - ${c.readme ? `readme ${c.readme}` : page.url()}`,
    `# title: ${title}`,
    `# positions are x,y,w,h in page CSS px (${c.fullPage ? "whole page" : "viewport"}); selectors are Playwright selectors for "marks" and "actions"`,
    line(["# role", "name", "selector", "x,y,w,h"]),
    ...rows.map(line),
    els.length > 250 ? `# ... ${els.length - 250} more not listed` : "",
  ].join("\n");
  fs.writeFileSync(file, text + "\n");
}

const env = (s) => s.replace(/\$\{(\w+)\}/g, (_, v) => {
  if (process.env[v] === undefined) throw new Error(`environment variable ${v} is not set`);
  return process.env[v];
});
// A repo-relative path keeps its ?query / #hash (e.g. examples/windbg/index.html#readfile:stack).
const resolveUrl = (u) => {
  if (/^[a-z]+:/i.test(u)) return u;
  const [, file, rest] = u.match(/^([^?#]*)(.*)$/);
  return pathToFileURL(path.resolve(root, file)).href + rest;
};

if (appEntries.length) {
  if (process.platform !== "win32") throw new Error("desktop captures (\"app\") need Windows");
  // --only <name> on a desktop shot re-runs its whole session: later shots need the earlier steps.
  const all = flag("url") || flag("readme") ? [] : JSON.parse(fs.readFileSync(path.join(videoDir(id), "captures.json"), "utf8"));
  const sessions = [];
  for (const c of all.filter((c) => c.app)) {
    if (c.app.launch || !sessions.length) sessions.push({ app: c.app, shots: [] });
    sessions.at(-1).shots.push({ name: c.name, steps: c.steps ?? [], marks: c.marks ?? {} });
  }
  const wanted = new Set(appEntries.map((c) => c.name));
  for (const s of sessions.filter((s) => s.shots.some((x) => wanted.has(x.name)))) {
    const spec = path.join(listDir, `desktop-${s.shots[0].name}.spec.json`);
    fs.writeFileSync(spec, JSON.stringify({ id, root, outDir, listDir, app: s.app, shots: s.shots }, null, 2));
    console.log(`desktop: driving ${s.app.launch} for ${s.shots.length} shot(s) - don't touch the mouse or keyboard`);
    const r = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(root, "scripts", "capture-desktop.ps1"), "-Spec", spec], { stdio: "inherit" });
    if (r.status !== 0) process.exit(r.status ?? 1);
  }
}

const browser = captures.length ? await chromium.launch({ executablePath: findChrome() }) : null;
try {
  for (const given of captures) {
    // A README is rendered to a local page first, then captured like any page.
    const c = given.readme ? { width: 1200, height: 645, fullPage: true, ...given } : given;
    let pageUrl;
    if (c.readme) {
      const { text, base } = await loadReadme(c.readme, root);
      const html = path.join(listDir, `${c.name}.readme.html`);
      fs.writeFileSync(html, readmeHtml(text, { base, title: c.title ?? path.basename(c.readme.split(/[?#]/)[0]) }));
      pageUrl = pathToFileURL(html).href;
    } else if (c.url) pageUrl = resolveUrl(c.url);
    else throw new Error(`${c.name}: give "url" or "readme"`);
    const width = c.width ?? 1600;
    const height = c.height ?? 900;
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: c.scale ?? 2,
      colorScheme: c.colorScheme ?? "light",
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    await page.goto(pageUrl, { waitUntil: "networkidle" });
    for (const a of c.actions ?? []) {
      if (a.click) await page.click(a.click);
      else if (a.fill) await page.fill(a.fill[0], env(a.fill[1]));
      else if (a.press) await page.keyboard.press(a.press);
      else if (a.hover) await page.hover(a.hover);
      else if (a.drag) await page.dragAndDrop(a.drag[0], a.drag[1]);
      else if (a.waitFor) await page.waitForSelector(a.waitFor);
      else if (a.scroll) await page.mouse.wheel(0, a.scroll);
      else if (a.scrollTo) await page.locator(a.scrollTo).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
      else if (a.goto) await page.goto(resolveUrl(a.goto), { waitUntil: "networkidle" });
      if (a.wait) await page.waitForTimeout(a.wait);
    }
    const css = [(c.hide ?? []).map((s) => `${s} { visibility: hidden !important; }`).join("\n"), c.css ?? ""].join("\n");
    if (css.trim()) await page.addStyleTag({ content: css });
    await page.waitForTimeout(150);

    // Mark positions in page CSS px (document coordinates for a full-page shot).
    const marks = {};
    for (const [mark, selector] of Object.entries(c.marks ?? {})) {
      const box = await page.locator(selector).first().boundingBox();
      if (!box) throw new Error(`${c.name}: mark "${mark}" - nothing visible matches ${selector}`);
      const sx = c.fullPage ? await page.evaluate(() => window.scrollX) : 0;
      const sy = c.fullPage ? await page.evaluate(() => window.scrollY) : 0;
      marks[mark] = { x: Math.round(box.x + sx), y: Math.round(box.y + sy), w: Math.round(box.width), h: Math.round(box.height) };
    }
    const list = path.join(listDir, `${c.name}.elements.txt`);
    await writeElementList(page, c, list);
    const png = path.join(outDir, `${c.name}.png`);
    await page.screenshot({ path: png, fullPage: Boolean(c.fullPage) });
    const size = c.fullPage ? await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight })) : { w: width, h: height };
    fs.writeFileSync(
      path.join(outDir, `${c.name}.json`),
      JSON.stringify({ url: c.url ?? c.readme, width: size.w, height: size.h, marks }, null, 2) + "\n",
    );
    console.log(`${shown(outDir)}/${c.name}.png  ${size.w}x${size.h}  marks: ${Object.keys(marks).join(", ") || "-"}
  elements: out/screens/${id}/${c.name}.elements.txt`);
    await context.close();
  }
} finally {
  await browser?.close();
}
