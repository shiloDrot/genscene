// Checks a video's layout and prints the result as text, so problems can be
// found (and fixed by someone reading the output - a person or Claude)
// without looking at images.
//
//   node scripts/check.mjs <video-id>                  # problems only
//   node scripts/check.mjs <video-id> --describe       # also: what is on screen at each moment
//   node scripts/check.mjs <video-id> --scene search   # one scene
//   node scripts/check.mjs <video-id> --every 15       # also sample every 15 frames (slower, more thorough)
//   node scripts/check.mjs <video-id> --min-font 24    # smallest acceptable text, in px at 1080p
//
// It renders the video in headless Chrome (nothing is encoded) at each
// sentence of the narration (a moment after it starts, once entrances have
// landed) and at the end of each scene, and reads the page:
//
//   - text past the edge of the frame, into the caption band, or cut off by its box
//   - text overlapping other text, or covering an icon
//   - a callout label covering the thing its ring points at
//   - text smaller than --min-font (default 24 px; style guide: ~28 px)
//   - errors thrown while rendering
//
// A scene that breaks a rule on purpose (say, shows text too small to make
// a point) wraps that part in <div data-check="ignore">: it is still listed
// by --describe but never reported as a problem.
//
// --describe lists, for each moment, the sentence being spoken and every
// visible text, icon, image, callout and the cursor with its position
// (x, y, width x height in 1920x1080 frame pixels) - a text version of a still.
//
// Exit code 1 when there are problems. Things drawn into a screenshot or a
// shape's colour are not seen: watch the final preview in `npm run studio`.
import { openEngine } from "./lib/engine.mjs";
import { loadTimeline, seconds, STAGE_HEIGHT, WIDTH } from "./lib/timing.mjs";

const args = process.argv.slice(2);
const id = args[0];
if (!id || id.startsWith("--")) {
  console.error("usage: node scripts/check.mjs <video-id> [--describe] [--scene <key>] [--every N] [--min-font 24]");
  process.exit(2);
}
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const describe = args.includes("--describe");
const onlyScene = flag("scene");
const every = Number(flag("every", 0));
const minFont = Number(flag("min-font", 24));
// Frames after a sentence starts before sampling: lets pop()/ramp() entrances land.
const SETTLE = 14;

const timeline = loadTimeline(id);
// Without captions the stage sits lower (see ExplainerVideo); the band below it stays clear.
const stageEnd = timeline.stageTop + STAGE_HEIGHT;
const scenes = onlyScene ? timeline.scenes.filter((s) => s.key === onlyScene) : timeline.scenes;
if (!scenes.length) {
  console.error(`no scene "${onlyScene}" in ${id} - scenes: ${timeline.scenes.map((s) => s.key).join(", ")}`);
  process.exit(2);
}

/** Moments to sample: [{ frame, scene, said }]. */
const moments = [];
for (const s of scenes) {
  const last = s.start + s.frames - 10; // before the fade-out
  const frames = new Set(s.sentences.map((x) => Math.min(x.frame + SETTLE, last)));
  frames.add(last);
  if (every > 0) for (let f = s.start + 8; f < last; f += every) frames.add(f);
  for (const frame of [...frames].sort((a, b) => a - b)) {
    const said = [...s.sentences].reverse().find((x) => x.frame <= frame)?.text ?? "";
    moments.push({ frame, scene: s.key, said, end: last });
  }
}

// Runs in the page: everything visible, as boxes in frame pixels.
function inspect() {
  const items = [];
  const frameBox = { x: 0, y: 0, w: innerWidth, h: innerHeight };
  const box = (r) => ({ x: r.left, y: r.top, w: r.width, h: r.height });
  const clip = (a, b) => {
    const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
    return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) };
  };
  // Opacity (product over ancestors), zoom (scale from CSS transforms) and
  // the visible part after every overflow-clipping ancestor.
  const context = (el) => {
    let opacity = 1;
    let visible = null;
    let scrolled = false;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden") return null;
      opacity *= Number(cs.opacity);
      if (e !== el && (cs.overflowX !== "visible" || cs.overflowY !== "visible")) {
        const b = box(e.getBoundingClientRect());
        visible = visible ? clip(visible, b) : b;
        if (e.dataset?.check === "scroll") scrolled = true;
      }
    }
    return { opacity, clipBox: visible ?? frameBox, scrolled };
  };
  const zoomOf = (el) => {
    const h = el instanceof HTMLElement ? el.offsetHeight : 0;
    return h > 0 ? el.getBoundingClientRect().height / h : 1;
  };
  const push = (kind, el, rect, extra = {}) => {
    const ctx = context(el);
    if (!ctx || ctx.opacity < 0.3 || rect.w < 1 || rect.h < 1) return;
    const shown = clip(clip(rect, ctx.clipBox), frameBox);
    if (shown.w < 1 || shown.h < 1) return;
    items.push({ kind, rect, shown, opacity: Math.round(ctx.opacity * 100) / 100, scrolled: ctx.scrolled, ignore: Boolean(el.closest("[data-check=ignore]")), el, ...extra });
  };

  // Text hidden behind something opaque drawn on top of it (a card over an
  // app screen) isn't on screen: it can't overlap anything or be too small.
  // Hit-tested at a few points across the text; elements with
  // pointer-events: none are skipped by the hit test, so they never hide text.
  const opaqueAt = (e) => {
    for (let a = e; a && a !== document.documentElement; a = a.parentElement) {
      if (Number(getComputedStyle(a).opacity) < 0.95) return false;
    }
    const m = getComputedStyle(e).backgroundColor.match(/rgba?\(([^)]+)\)/);
    if (!m) return false;
    const parts = m[1].split(/[ ,/]+/).filter(Boolean);
    return parts.length < 4 || Number(parts[3]) >= 0.95;
  };
  // Returns the opaque elements on top of the text, and whether they hide all of it.
  const occluders = [];
  const covering = (el, r) => {
    const xs = [0.15, 0.5, 0.85].map((t) => r.x + r.w * t);
    const y = r.y + r.h / 2;
    const over = new Set();
    let all = true;
    for (const x of xs) {
      let hidden = false;
      if (x >= 0 && y >= 0 && x < innerWidth && y < innerHeight) {
        for (const hit of document.elementsFromPoint(x, y)) {
          if (hit === el || el.contains(hit) || hit.contains(el)) break;
          if (opaqueAt(hit)) { hidden = true; over.add(hit); break; }
        }
      }
      if (!hidden) all = false;
    }
    const ids = [...over].map((e) => (occluders.includes(e) ? occluders.indexOf(e) : occluders.push(e) - 1));
    return { all, ids };
  };

  // How many pixels text sticks out of the bordered box it is written in
  // (a panel, a card), left or right; touching the border counts. 0 = it fits.
  // Text placed beside its box on purpose (its middle is outside) is left out.
  const spill = (el, r) => {
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      const left = parseFloat(cs.borderLeftWidth), right = parseFloat(cs.borderRightWidth);
      if (!left || !right || cs.borderLeftStyle === "none" || cs.borderLeftColor === "rgba(0, 0, 0, 0)") continue;
      const b = box(e.getBoundingClientRect());
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      if (cx < b.x || cx > b.x + b.w || cy < b.y || cy > b.y + b.h) return 0;
      return Math.max(0, Math.ceil(Math.max(b.x + left - r.x, r.x + r.w - (b.x + b.w - right))));
    }
    return 0;
  };

  // Text: one item per element that has its own text, boxed by the text itself.
  const walker = document.createTreeWalker(document.getElementById("root"), NodeFilter.SHOW_TEXT);
  const byEl = new Map();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || !n.parentElement) continue;
    const el = n.parentElement;
    if (!byEl.has(el)) byEl.set(el, []);
    byEl.get(el).push(n);
  }
  for (const [el, nodes] of byEl) {
    if (el.closest("[data-check=cursor]")) continue;
    const range = document.createRange();
    let r = null;
    for (const n of nodes) {
      range.selectNodeContents(n);
      const b = box(range.getBoundingClientRect());
      if (b.w < 1 || b.h < 1) continue;
      r = r ? { x: Math.min(r.x, b.x), y: Math.min(r.y, b.y), w: Math.max(r.x + r.w, b.x + b.w) - Math.min(r.x, b.x), h: Math.max(r.y + r.h, b.y + b.h) - Math.min(r.y, b.y) } : b;
    }
    if (!r) continue;
    const cover = covering(el, r);
    if (cover.all) continue;
    const text = nodes.map((n) => n.textContent).join(" ").replace(/\s+/g, " ").trim();
    const cs = getComputedStyle(el);
    // SVG text scales with its viewBox: use the drawn height instead of font-size.
    const font = el instanceof SVGElement ? r.h * 0.8 : parseFloat(cs.fontSize) * zoomOf(el);
    const role = el.closest("[data-check=caption]") ? "caption" : el.closest("[data-check=callout]") ? "callout" : "text";
    push(role, el, r, { label: text, font: Math.round(font), zoomed: zoomOf(el) > 1.05, chrome: Boolean(el.closest("[data-check=chrome]")), under: cover.ids, spill: spill(el, r) });
  }
  for (const el of document.querySelectorAll("[data-icon]")) {
    push("icon", el, box(el.getBoundingClientRect()), { label: el.dataset.icon });
  }
  for (const el of document.querySelectorAll("img")) {
    const src = decodeURIComponent(new URL(el.src, location.href).pathname).replace(/^\//, "");
    push("image", el, box(el.getBoundingClientRect()), { label: src });
  }
  for (const el of document.querySelectorAll("[data-check=ring]")) {
    push("ring", el, box(el.getBoundingClientRect()), { label: "" });
  }
  for (const el of document.querySelectorAll("[data-check=cursor]")) {
    const r = box(el.getBoundingClientRect());
    push("cursor", el, r, { label: "" });
  }

  // Nesting, so text inside an icon (a calendar's day) isn't "covering" it.
  // Which occluders each item is drawn in (text on a card is on top of what the card hides).
  const out = items.map(({ el, ...rest }) => ({ ...rest, on: occluders.map((o, k) => (o.contains(el) ? k : -1)).filter((k) => k >= 0) }));
  out.forEach((a, i) => {
    a.index = i;
    a.inside = items.map((b, j) => (j !== i && b.el !== items[i].el && b.el.contains(items[i].el) ? j : -1)).filter((j) => j >= 0);
  });
  return out;
}

const area = (r) => Math.max(0, r.w) * Math.max(0, r.h);
const overlap = (a, b) => {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  return area({ x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y });
};
const r0 = (n) => Math.round(n);
const where = (r) => `${r0(r.x)},${r0(r.y)} ${r0(r.w)}x${r0(r.h)}`;
const quote = (s) => `"${s.length > 50 ? s.slice(0, 47) + "..." : s}"`;
const name = (it) => (it.kind === "icon" ? `icon ${it.label}` : it.kind === "image" ? `image ${it.label}` : quote(it.label));

function problems(all) {
  const found = [];
  // Keep indices stable (nesting refers to them); just drop ignored items.
  const items = all.map((it) => (it.ignore ? { ...it, kind: "ignored" } : it));
  const texts = items.filter((it) => it.kind === "text" || it.kind === "callout");
  for (const t of texts) {
    const r = t.rect;
    if (!t.zoomed && !t.scrolled) {
      const past = [];
      if (r.x < -2) past.push(`left by ${r0(-r.x)} px`);
      if (r.x + r.w > WIDTH + 2) past.push(`right by ${r0(r.x + r.w - WIDTH)} px`);
      if (r.y < -2) past.push(`top by ${r0(-r.y)} px`);
      if (past.length) found.push(`${quote(t.label)} goes past the frame edge (${past.join(", ")})`);
      else if (t.shown.y + t.shown.h > stageEnd + 2) found.push(`${quote(t.label)} reaches into the caption band (bottom at y=${r0(t.shown.y + t.shown.h)}, stage ends at ${stageEnd})`);
      else if (!t.scrolled && area(t.shown) < area(r) * 0.9) found.push(`${quote(t.label)} is cut off by the box around it (${r0(100 - (100 * area(t.shown)) / area(r))}% hidden)`);
    }
    if (t.spill > 0 && !t.scrolled) found.push(`${quote(t.label)} is too wide for its box (${t.spill} px over the border)`);
    if (t.font < minFont && !t.chrome) found.push(`${quote(t.label)} is ${t.font} px - too small (min ${minFont} px)`);
  }
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], b = texts[j];
      if (a.inside.includes(b.index) || b.inside.includes(a.index)) continue; // a word inside its line
      // One is on an opaque card or pill that hides part of the other: the card is on top.
      if (a.under.some((k) => b.on.includes(k)) || b.under.some((k) => a.on.includes(k))) continue;
      const o = overlap(a.shown, b.shown);
      if (o > 0.15 * Math.min(area(a.shown), area(b.shown))) found.push(`${quote(a.label)} and ${quote(b.label)} overlap`);
    }
  }
  for (const t of texts) {
    for (const [k, ic] of items.entries()) {
      if (ic.kind !== "icon" || t.inside.includes(k)) continue;
      if (overlap(t.shown, ic.shown) > 0.25 * area(ic.shown)) found.push(`${quote(t.label)} covers icon ${ic.label}`);
    }
  }
  const rings = items.filter((it) => it.kind === "ring");
  for (const c of items.filter((it) => it.kind === "callout")) {
    for (const ring of rings) {
      const target = { x: ring.rect.x + 12, y: ring.rect.y + 12, w: ring.rect.w - 24, h: ring.rect.h - 24 };
      if (overlap(c.shown, target) > 0.1 * area(c.shown)) found.push(`callout ${quote(c.label)} covers the thing a callout ring points at (${where(target)})`);
    }
  }
  return found;
}

const engine = await openEngine();
const issues = new Map(); // message -> { scene, from, to, count }
let errors = 0;
try {
  const view = await engine.openComposition(id);
  if (view.meta.durationInFrames !== timeline.totalFrames) {
    console.log(`note: the composition is ${view.meta.durationInFrames} frames, durations.json says ${timeline.totalFrames} - re-run npm run voice -- ${id}?`);
  }
  console.log(`${id}: checking ${moments.length} moments in ${scenes.length} scene(s), ${seconds(timeline.totalFrames)} s\n`);
  let lastScene = null;
  for (const m of moments) {
    try {
      await view.setFrame(m.frame);
    } catch (e) {
      errors++;
      console.log(`ERROR ${m.scene} ${seconds(m.frame)} s (frame ${m.frame}): ${e.message}`);
      continue;
    }
    const items = await view.page.evaluate(inspect);
    let found = problems(items);
    // Keep only what is still wrong 10 frames later: things mid-entrance or
    // mid-move (still small, still sliding past each other) are not problems.
    const later = Math.min(m.frame + 10, m.end);
    if (found.length && later > m.frame) {
      await view.setFrame(later);
      const again = new Set(problems(await view.page.evaluate(inspect)));
      found = found.filter((p) => again.has(p));
    }
    for (const msg of found) {
      const k = `${m.scene}|${msg}`;
      const prev = issues.get(k);
      if (prev) prev.to = m.frame;
      else issues.set(k, { scene: m.scene, msg, from: m.frame, to: m.frame });
    }
    if (describe) {
      if (m.scene !== lastScene) {
        const s = timeline.scenes.find((x) => x.key === m.scene);
        console.log(`== ${m.scene}  ${seconds(s.start)}-${seconds(s.start + s.frames)} s`);
        lastScene = m.scene;
      }
      console.log(`  @ ${seconds(m.frame)} s (frame ${m.frame})  saying: ${quote(m.said)}`);
      const shown = items
        .filter((it) => it.kind !== "caption")
        .sort((a, b) => a.shown.y - b.shown.y || a.shown.x - b.shown.x);
      for (const it of shown) {
        const fade = it.opacity < 0.95 ? `  (opacity ${it.opacity})` : "";
        const font = it.font ? `  ${it.font}px` : "";
        const label = it.kind === "ring" ? "callout ring" : it.kind === "cursor" ? "cursor" : it.kind === "callout" ? `callout ${quote(it.label)}` : name(it);
        console.log(`      ${label.padEnd(44)} ${where(it.shown)}${font}${fade}`);
      }
    }
  }
} finally {
  await engine.close();
}

const list = [...issues.values()];
if (describe) console.log("");
if (!list.length && !errors) {
  console.log(`OK - no layout problems found at ${moments.length} moments. Watch it once in \`npm run studio\` for timing and sound.`);
} else {
  console.log(`${list.length} problem(s)${errors ? `, ${errors} render error(s)` : ""}:`);
  for (const p of list) {
    const when = p.from === p.to ? `${seconds(p.from)} s` : `${seconds(p.from)}-${seconds(p.to)} s`;
    console.log(`  ${p.scene.padEnd(14)} ${when.padEnd(12)} ${p.msg}`);
  }
  process.exitCode = 1;
}
