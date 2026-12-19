// The renderer: serves the compositions with Vite, opens them in headless
// Chrome, steps through the frames, screenshots each one and hands it to the
// in-browser encoder (src/engine/encoder.ts), which mixes in the voiceover.
//
//   const engine = await openEngine();
//   await engine.renderVideo("how-a-cache-works", "dist/how-a-cache-works.mp4");
//   await engine.renderStill("how-a-cache-works", 75, "dist/poster.jpg", { scale: 0.5 });
//   await engine.close();
import { createHash } from "node:crypto";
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
    // Runs `fn` in the page for `what` (a frame, or a range of them) and
    // reports page errors with it. An error thrown while React renders a scene
    // doesn't reject the call - the scene just goes blank - so report what the
    // page logged too.
    const inPage = async (what, fn, arg) => {
      const seen = errors.length;
      let result;
      try {
        result = await page.evaluate(fn, arg);
      } catch (e) {
        throw new Error(`${id}, ${what}: ${e.message.split("\n")[0]}${errors.length ? `\n${errors.join("\n")}` : ""}`);
      }
      if (errors.length > seen) throw new Error(`${id}, ${what}: ${errors.slice(seen).join("\n").split("\n").slice(0, 3).join("\n")}`);
      return result;
    };
    return {
      page,
      meta,
      setFrame: (frame) => inPage(`frame ${frame}`, (f) => window.__engine.setFrame(f), frame),
      /** A hash of what each frame in [from, to) shows (see fingerprint() in src/engine/main.tsx). */
      fingerprints: (from, to) => inPage(`frames ${from}-${to - 1}`, ([a, b]) => window.__engine.fingerprints(a, b), [from, to]),
      styles: () => page.evaluate(() => window.__engine.styles()),
      screenshot: (opts = {}) => page.screenshot({ animations: "disabled", caret: "hide", ...opts }),
      audio: () => page.evaluate(() => window.__engine.audio()),
    };
  }

  /** Where renderVideo() keeps each video's encoded chunks between renders. */
  const cacheDir = (id) => path.join(root, "out", "render-cache", id);

  /**
   * Renders the whole composition into `out`. Returns the path written: the
   * extension becomes .webm when the browser can't encode H.264.
   *
   * It works in chunks, one per scene (the composition's markers), and keeps
   * them in out/render-cache/<id>/: first it steps through every frame
   * without capturing, taking a fingerprint of what each shows; a chunk whose
   * fingerprints (and encoder settings) match a kept one is reused, so a
   * re-render after editing one scene encodes only that scene. Inside a
   * chunk, a run of identical frames is captured and encoded once, as one
   * long frame (so the file has a variable frame rate - fine for players and
   * YouTube). Then the chunks are joined without re-encoding and the
   * voiceover is mixed in.
   *
   * `concurrency`: pages capturing frames in parallel. Chrome captures one
   * frame at a time per browser, so more than 2 rarely helps (measured: 4
   * pages were slower). `hardware`: GPU H.264 encoder - about
   * twice as fast, may leave a 1-pixel line at the bottom edge; for drafts.
   * `fresh`: ignore kept chunks and encode everything again.
   */
  async function renderVideo(id, out, { concurrency = 2, audio = true, hardware = false, quality = 92, fresh = false, chunked = true } = {}) {
    const views = await Promise.all(Array.from({ length: concurrency }, () => openComposition(id)));
    const { width, height, fps, durationInFrames, markers = [] } = views[0].meta;
    const t0 = Date.now();
    const elapsed = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
    // Where the time goes, printed at the end: wall-clock seconds per phase,
    // and (inside "encode") the busy time of each step - capture and encoding
    // overlap, so those two can add up to more than the phase.
    const time = { check: 0, encode: 0, join: 0, render: 0, screenshot: 0, encoder: 0 };
    const since = (t) => (Date.now() - t) / 1000;

    // 1. Fingerprint every frame (no capture): each page takes a stretch.
    const prints = new Array(durationInFrames);
    let printed = 0;
    const STEP = 30;
    const per = Math.ceil(durationInFrames / views.length);
    await Promise.all(
      views.map(async (v, k) => {
        const end = Math.min((k + 1) * per, durationInFrames);
        for (let f = k * per; f < end; f += STEP) {
          const hs = await v.fingerprints(f, Math.min(f + STEP, end));
          hs.forEach((h, i) => (prints[f + i] = h));
          printed += hs.length;
          if (printed % (STEP * 10) < STEP) process.stdout.write(`\r  ${id}: checking frame ${printed}/${durationInFrames}   `);
        }
      }),
    );

    time.check = since(t0);

    // 2. Chunks: one per scene, or (without markers) every 10 s.
    const cuts = chunked
      ? markers.length > 1
        ? markers.map((m) => m.frame)
        : Array.from({ length: Math.ceil(durationInFrames / (fps * 10)) }, (_, i) => i * fps * 10)
      : [0];
    const starts = [...new Set([0, ...cuts.filter((f) => f > 0 && f < durationInFrames)])].sort((a, b) => a - b);
    const encContext = await browser.newContext();
    contexts.push(encContext);
    const enc = await encContext.newPage();
    const encErrors = [];
    enc.on("pageerror", (e) => encErrors.push(e.message));
    await enc.goto(`${url}encoder.html`);
    await enc.waitForFunction(() => window.__encoder?.ready, null, { timeout: 120_000 });
    const settings = { width, height, fps, hardware };
    const info = await enc.evaluate((o) => window.__encoder.probe({ ...o, audio: true }), settings);
    const ext = info.container;
    // Anything that changes how a chunk is encoded is part of its key.
    const encoderKey = [
      "genscene-chunk-1",
      fs.readFileSync(path.join(root, "src", "engine", "encoder.ts"), "utf8"),
      JSON.parse(fs.readFileSync(path.join(root, "node_modules", "mediabunny", "package.json"), "utf8")).version,
      browser.version(),
      JSON.stringify({ ...settings, quality, info }),
      await views[0].styles(),
    ].join("\n");
    const dir = cacheDir(id);
    fs.mkdirSync(dir, { recursive: true });
    const chunks = starts.map((start, i) => {
      const end = starts[i + 1] ?? durationInFrames;
      const key = createHash("sha256").update(encoderKey).update(prints.slice(start, end).join(",")).digest("hex").slice(0, 32);
      const file = path.join(dir, `${key}.${ext}`);
      return { start, end, key, file, reuse: !fresh && fs.existsSync(file) };
    });
    const todo = chunks.filter((c) => !c.reuse);
    const todoFrames = todo.reduce((n, c) => n + c.end - c.start, 0);
    process.stdout.write(`\r  ${id}: ${chunks.length - todo.length} of ${chunks.length} scenes unchanged; encoding ${todo.length} (${elapsed()})   \n`);

    // 3. Encode the missing chunks: each run of identical frames once.
    let done = durationInFrames - todoFrames;
    let captured = 0;
    const t1 = Date.now();
    const progress = () => {
      const fps = (done - (durationInFrames - todoFrames)) / Math.max((Date.now() - t1) / 1000, 0.001);
      process.stdout.write(`\r  ${id}: frame ${done}/${durationInFrames}  (${fps.toFixed(1)} fps)   `);
    };
    for (const c of todo) {
      const runs = [];
      for (let f = c.start; f < c.end; f++) {
        if (runs.length && prints[f] === prints[f - 1]) runs[runs.length - 1].frames++;
        else runs.push({ frame: f, frames: 1 });
      }
      await enc.evaluate((o) => window.__encoder.start({ ...o, audio: false }), settings);
      // Capture and encode overlap: while the encoder works through one batch,
      // the pages render the next. At most a few batches wait in between.
      let encoding = Promise.resolve();
      const inFlight = [];
      for (let r = 0; r < runs.length; r += views.length) {
        const batch = await Promise.all(
          views.map(async (v, k) => {
            const run = runs[r + k];
            if (!run) return null;
            let t = Date.now();
            await v.setFrame(run.frame);
            time.render += since(t);
            t = Date.now();
            const shot = (await v.screenshot({ type: "jpeg", quality })).toString("base64");
            time.screenshot += since(t);
            return shot;
          }),
        );
        encoding = encoding.then(async () => {
          for (let k = 0; k < batch.length; k++) {
            const run = runs[r + k];
            if (!batch[k]) continue;
            const t = Date.now();
            await enc.evaluate(([b64, i, n]) => window.__encoder.addFrame(b64, i, n), [batch[k], run.frame - c.start, run.frames]);
            time.encoder += since(t);
            done += run.frames;
            captured++;
          }
          progress();
        });
        inFlight.push(encoding);
        if (inFlight.length > 3) await inFlight.shift();
      }
      await encoding;
      await enc.evaluate(() => window.__encoder.finish());
      if (encErrors.length) throw new Error(encErrors.join("\n"));
      fs.writeFileSync(c.file, await readResult(enc));
    }
    progress();
    process.stdout.write("\n");
    time.encode = since(t1);

    // 4. Join the chunks (no re-encoding) and mix in the voiceover.
    await enc.route("**/__render-cache/**", (route) => {
      const name = decodeURIComponent(new URL(route.request().url()).pathname.split("/").pop());
      route.fulfill({ path: path.join(dir, path.basename(name)) });
    });
    try {
      await enc.evaluate(
        (o) => window.__encoder.join(o),
        { ...settings, audio, chunks: chunks.map((c) => ({ url: `/__render-cache/${path.basename(c.file)}`, start: c.start / fps })) },
      );
    } catch (e) {
      // Chunks from different encoder runs can differ in their stream headers
      // (seen with hardware encoders): render once more as a single chunk.
      if (!String(e.message).includes("chunks encoded differently") || !chunked) throw e;
      console.log(`  ${id}: the chunks can't be joined as they are - encoding the whole video in one piece`);
      await Promise.all(views.map((v) => v.page.context().close()));
      await encContext.close();
      return renderVideo(id, out, { concurrency, audio, hardware, quality, fresh: true, chunked: false });
    }
    if (audio) {
      // Every <Audio> registers itself when its frame renders; the fingerprint
      // pass rendered them all.
      const placements = new Map();
      for (const v of views) for (const p of await v.audio()) placements.set(`${p.startFrame}|${p.src}`, p);
      await enc.evaluate(([tracks, n]) => window.__encoder.addAudio(tracks, n), [[...placements.values()], durationInFrames]);
    }
    await enc.evaluate(() => window.__encoder.finish());
    if (encErrors.length) throw new Error(encErrors.join("\n"));
    const file = info.container === "mp4" ? out : out.replace(/\.[^.]+$/, "") + ".webm";
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, await readResult(enc));
    if (info.container !== "mp4") {
      console.log(`  This browser can't encode H.264, so the video is WebM (${info.videoCodec}/${info.audioCodec}). Use Chrome or Edge for MP4.`);
    }
    // Keep only this render's chunks: an old version of a scene isn't reused.
    const keep = new Set(chunks.map((c) => path.basename(c.file)));
    for (const name of fs.readdirSync(dir)) if (!keep.has(name)) fs.rmSync(path.join(dir, name), { force: true });
    time.join = since(t0) - time.check - time.encode;
    console.log(`  ${id}: encoded ${captured} pictures for ${todoFrames} of ${durationInFrames} frames in ${elapsed()}`);
    const f = (x) => `${x.toFixed(1)} s`;
    console.log(
      `  ${id}: time - check ${f(time.check)}, encode ${f(time.encode)} (drawing frames ${f(time.render)}, screenshots ${f(time.screenshot)}, encoder ${f(time.encoder)}), join + audio ${f(time.join)}`,
    );
    await Promise.all(views.map((v) => v.page.context().close()));
    await encContext.close();
    return { file, ...info, chunks: chunks.length, reused: chunks.length - todo.length, encodedFrames: captured };
  }

  /** The encoder's finished file, read in pieces (large videos don't fit one message). */
  async function readResult(enc) {
    const length = await enc.evaluate(() => window.__encoder.resultLength());
    const parts = [];
    for (let i = 0; i < length; i += 8_000_000) parts.push(await enc.evaluate(([o, n]) => window.__encoder.read(o, n), [i, 8_000_000]));
    return Buffer.from(parts.join(""), "base64");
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
