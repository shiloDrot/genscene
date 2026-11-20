// The renderer: serves the compositions with Vite, opens them in headless
// Chrome, steps through the frames, screenshots each one and hands it to the
// in-browser encoder (src/engine/encoder.ts), which mixes in the voiceover.
//
//   const engine = await openEngine();
//   await engine.renderVideo("how-a-cache-works", "dist/how-a-cache-works.mp4");
//   await engine.renderStill("how-a-cache-works", 75, "dist/poster.jpg", { scale: 0.5 });
//   await engine.close();
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { findChrome } from "./browser.mjs";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export async function openEngine() {
  const server = await createServer({
    root,
    configFile: path.join(root, "vite.config.mjs"),
    logLevel: "error",
    clearScreen: false,
    server: { port: 0, hmr: false, watch: null },
  });
  await server.listen();
  const url = server.resolvedUrls.local[0];
  const browser = await chromium.launch({ executablePath: findChrome() });
  const contexts = [];

  /** A page showing one composition, ready to be stepped with setFrame(). */
  async function openComposition(id, { scale = 1 } = {}) {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
    contexts.push(context);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    // Vite may reload the page once while it bundles dependencies on first run.
    for (let attempt = 0; ; attempt++) {
      try {
        await page.goto(`${url}?render=${encodeURIComponent(id)}`);
        await page.waitForFunction(() => window.__engine?.ready || window.__engine?.error, null, { timeout: 120_000 });
        break;
      } catch (e) {
        if (attempt >= 2) throw e;
      }
    }
    const error = await page.evaluate(() => window.__engine.error);
    if (error) throw new Error(`${id}: ${error}`);
    const meta = await page.evaluate(() => window.__engine.comp);
    await page.setViewportSize({ width: meta.width, height: meta.height });
    return {
      page,
      meta,
      async setFrame(frame) {
        try {
          await page.evaluate((f) => window.__engine.setFrame(f), frame);
        } catch (e) {
          throw new Error(`${id}, frame ${frame}: ${e.message.split("\n")[0]}${errors.length ? `\n${errors.join("\n")}` : ""}`);
        }
      },
      screenshot: (opts = {}) => page.screenshot({ animations: "disabled", caret: "hide", ...opts }),
      audio: () => page.evaluate(() => window.__engine.audio()),
    };
  }

  /**
   * Renders the whole composition into `out`. Returns the path written: the
   * extension becomes .webm when the browser can't encode H.264.
   * `concurrency`: pages capturing frames in parallel (the encoder is usually
   * the limit, so more rarely helps). `hardware`: GPU H.264 encoder - about
   * twice as fast, may leave a 1-pixel line at the bottom edge; for drafts.
   */
  async function renderVideo(id, out, { concurrency = 2, audio = true, hardware = false, quality = 92 } = {}) {
    const views = await Promise.all(Array.from({ length: concurrency }, () => openComposition(id)));
    const { width, height, fps, durationInFrames } = views[0].meta;

    const encContext = await browser.newContext();
    contexts.push(encContext);
    const enc = await encContext.newPage();
    const encErrors = [];
    enc.on("pageerror", (e) => encErrors.push(e.message));
    await enc.goto(`${url}encoder.html`);
    await enc.waitForFunction(() => window.__encoder?.ready, null, { timeout: 120_000 });
    const info = await enc.evaluate((o) => window.__encoder.start(o), { width, height, fps, audio, hardware });

    const t0 = Date.now();
    const progress = (done) => {
      const secs = (Date.now() - t0) / 1000;
      process.stdout.write(`\r  ${id}: frame ${done}/${durationInFrames}  (${(done / Math.max(secs, 0.001)).toFixed(1)} fps)   `);
    };
    // Capture and encode overlap: while the encoder works through one batch,
    // the pages render the next. At most a few batches wait in between.
    let encoding = Promise.resolve();
    const inFlight = [];
    let encoded = 0;
    for (let f = 0; f < durationInFrames; f += views.length) {
      const batch = await Promise.all(
        views.map(async (v, k) => {
          const frame = f + k;
          if (frame >= durationInFrames) return null;
          await v.setFrame(frame);
          return (await v.screenshot({ type: "jpeg", quality })).toString("base64");
        }),
      );
      encoding = encoding.then(async () => {
        for (let k = 0; k < batch.length; k++) {
          if (batch[k]) await enc.evaluate(([b64, i]) => window.__encoder.addFrame(b64, i), [batch[k], f + k]);
        }
        encoded = Math.min(f + views.length, durationInFrames);
        if ((f / views.length) % 10 === 0) progress(encoded);
      });
      inFlight.push(encoding);
      if (inFlight.length > 3) await inFlight.shift();
    }
    await encoding;
    progress(durationInFrames);
    process.stdout.write("\n");

    if (audio) {
      const placements = new Map();
      for (const v of views) for (const p of await v.audio()) placements.set(`${p.startFrame}|${p.src}`, p);
      await enc.evaluate(([tracks, n]) => window.__encoder.addAudio(tracks, n), [[...placements.values()], durationInFrames]);
    }
    await enc.evaluate(() => window.__encoder.finish());
    if (encErrors.length) throw new Error(encErrors.join("\n"));
    const length = await enc.evaluate(() => window.__encoder.resultLength());
    const parts = [];
    for (let i = 0; i < length; i += 8_000_000) parts.push(await enc.evaluate(([o, n]) => window.__encoder.read(o, n), [i, 8_000_000]));
    const file = info.container === "mp4" ? out : out.replace(/\.[^.]+$/, "") + ".webm";
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(parts.join(""), "base64"));
    if (info.container !== "mp4") {
      console.log(`  This browser can't encode H.264, so the video is WebM (${info.videoCodec}/${info.audioCodec}). Use Chrome or Edge for MP4.`);
    }
    await Promise.all(views.map((v) => v.page.context().close()));
    return { file, ...info };
  }

  /**
   * One frame as a PNG or JPEG (by the extension of `out`). `scale` resizes
   * the whole frame; `clip` ({ x, y, width, height } in frame pixels) crops it.
   */
  async function renderStill(id, frame, out, { scale = 1, clip, quality = 85 } = {}) {
    const v = await openComposition(id, { scale });
    await v.setFrame(frame);
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    const jpeg = /\.jpe?g$/i.test(out);
    await v.screenshot({ path: out, type: jpeg ? "jpeg" : "png", ...(jpeg ? { quality } : {}), ...(clip ? { clip } : {}) });
    await v.page.context().close();
    return out;
  }

  return {
    url,
    renderVideo,
    renderStill,
    openComposition,
    async close() {
      await browser.close();
      await server.close();
    },
  };
}
