// The dashboard's server side (`npm start` -> http://localhost:5173/app):
// a Vite plugin that adds a small JSON API next to the studio. It reads the
// videos' files to show where each one is in the pipeline, starts new videos,
// saves edits to voiceover.json, and runs the same scripts as the command line (voice,
// capture, check, publish) one at a time, streaming their output to the page.
//
// Local only: requests must come from this machine (loopback address and a
// localhost Host header), and anything that changes files needs the
// X-Explainer header, which other websites can't send without a CORS
// preflight this server never answers. Commands are built here from a fixed
// list - the page never sends a command line.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { FPS, LEAD, TAIL } from "./timing.mjs";
import { workReport } from "./work.mjs";
import { sharedSounds, spokenText } from "./spoken.mjs";
import { ipaWords } from "./ipa-hebrew.mjs";
import { ORDER_FILE, VIDEOS_DIR, isOwn, screensDir, shown, videoDir, videoIds as allVideoIds } from "./paths.mjs";

const ID = /^[a-z0-9][a-z0-9-]{0,60}$/;
const KEY = /^[A-Za-z][\w-]{0,40}$/;
const VOICES = ["af_heart", "af_bella", "af_nicole", "af_sarah", "af_sky", "am_michael", "am_fenrir", "am_adam", "bf_emma", "bf_isabella", "bm_george", "bm_lewis"];
// Hebrew videos ("lang": "he" in voiceover.json) are voiced by Piper "Noa"
// (scripts/tts-hebrew.py, the default) or a BlueTTS voice
// (scripts/tts-hebrew-blue.py, set up with npm run setup-hebrew -- --blue).
// Same list as in scripts/tts-kokoro.mjs.
const BLUE_VOICES = ["maya", "noa", "lily", "tamar", "shira", "yael", "emma", "sara", "adam", "daniel", "david", "jonathan", "ethan", "michael", "ariel"];
const HE_VOICES = ["he_noa", ...BLUE_VOICES.map((v) => `he_blue_${v}`)];
const voicesFor = (lang) => (lang === "he" ? HE_VOICES : VOICES);
const LANGS = ["en", "he"];

export function dashboard() {
  let root = process.cwd();
  return {
    name: "explainer-dashboard",
    apply: "serve",
    configResolved(config) {
      root = config.root;
    },
    configureServer(server) {
      // The renderer starts its own Vite server with the watcher off - no dashboard there.
      if (server.config.server.watch === null) return;
      const api = createApi(root);
      server.watcher.on("all", (_event, file) => api.fileChanged(file));
      server.middlewares.use(api.handle);
    },
  };
}

function createApi(root) {
  const rel = (p) => path.relative(root, p).split(path.sep).join("/");
  const abs = (...p) => path.join(root, ...p);
  const exists = (p) => fs.existsSync(p);
  const mtime = (p) => (exists(p) ? fs.statSync(p).mtimeMs : 0);
  const readJson = (p, fallback) => {
    try {
      return JSON.parse(fs.readFileSync(p, "utf8"));
    } catch {
      return fallback;
    }
  };
  /** Newest modification time of anything under `dir`. */
  const newest = (dir) => {
    if (!exists(dir)) return 0;
    const st = fs.statSync(dir);
    if (!st.isDirectory()) return st.mtimeMs;
    let t = 0;
    for (const e of fs.readdirSync(dir)) t = Math.max(t, newest(path.join(dir, e)));
    return t;
  };
  const stateDir = (id) => abs("out", "dashboard", id);

  // ---- live updates (server-sent events) ----
  const clients = new Set();
  const send = (event, data) => {
    const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of clients) res.write(msg);
  };
  setInterval(() => {
    for (const res of clients) res.write(": ping\n\n");
  }, 20_000).unref();
  const pending = new Set();
  let timer;
  const changed = (id) => {
    pending.add(id);
    clearTimeout(timer);
    timer = setTimeout(() => {
      send("changed", { ids: [...pending] });
      pending.clear();
    }, 300);
  };
  const fileChanged = (file) => {
    const r = rel(file);
    const m = r.match(/^(?:src|videos|public\/vo|public\/screens)\/([^/]+)\//);
    if (r.startsWith("src/shared/") || r === "src/Root.tsx") changed("*");
    else if (r === "videos/order.json") changed("order"); // no video by that name: only the list reloads
    else if (m) changed(m[1]);
  };

  // ---- what each video has ----
  function rootSource() {
    return fs.readFileSync(abs("src", "Root.tsx"), "utf8");
  }
  // The order videos are listed in: videos/order.json, an array of ids. Only the
  // order inside a folder matters. One file, so that reordering doesn't touch
  // the videos' own files (which would mark their checks and renders stale).
  const videoOrder = () => {
    const list = readJson(ORDER_FILE, []);
    return Array.isArray(list) ? list : [];
  };
  /** Every video: those in order.json first, in that order, then the rest by name. */
  function videoIds() {
    const order = videoOrder();
    const place = (id) => (order.includes(id) ? order.indexOf(id) : order.length);
    return allVideoIds().sort((a, b) => place(a) - place(b));
  }

  // "A / B /" -> "A/B": trimmed parts, no empty ones, at most 80 characters.
  const cleanFolder = (f) =>
    String(f ?? "")
      .split("/")
      .map((x) => x.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("/")
      .slice(0, 80);

  /**
   * A Hebrew scene's reading, word by word, each with the word of the text it
   * was read from when the words line up one to one (else null: the page asks
   * for the word). `fixed`: the voice was given these sounds ([[...]]).
   */
  function readingWords(voiced, scene, script) {
    const words = ipaWords(voiced.ipa ?? "", voiced.text).filter((w) => w.ipa);
    const bare = (t) =>
      t
        .split(/\s+/)
        .map((x) => x.replace(/^[^\p{L}\p{N}[]+|[^\p{L}\p{N}\]'"׳״-]+$/gu, "").replace(/["״]$/, ""))
        .filter(Boolean);
    const spoken = bare(voiced.text);
    // The scene's own words while the WAV is still of its text (a word with
    // fixed sounds is one [[...]] word of the voiced text, so they line up).
    const written = !scene.say && voiced.text === spokenText(scene, script) ? bare(scene.text) : null;
    const from = written?.length === words.length ? written : spoken.length === words.length ? spoken : null;
    return words.map((w, i) => ({
      shown: w.shown,
      ipa: w.ipa,
      word: from && !from[i].startsWith("[[") ? from[i] : null,
      fixed: spoken.length === words.length && spoken[i].startsWith("[["),
    }));
  }

  function videoInfo(id, full = false) {
    const dir = videoDir(id);
    const script = readJson(path.join(dir, "voiceover.json"), { id, scenes: [] });
    const durations = readJson(path.join(dir, "durations.json"), {});
    const voDir = abs("public", "vo", id);
    const voiced = readJson(path.join(voDir, "voiced.json"), null);
    const scriptTime = mtime(path.join(dir, "voiceover.json"));
    // Your own videos are registered by their index.tsx (src/Root.tsx finds
    // them); the examples in src/ by an entry in src/Root.tsx.
    const registered = isOwn(id) ? exists(path.join(dir, "index.tsx")) : new RegExp(`id:\\s*"${id}"`).test(rootSource());
    const component = fs.readdirSync(dir).find((f) => f.endsWith(".tsx") && f !== "index.tsx");
    const source = component ? fs.readFileSync(path.join(dir, component), "utf8") : "";

    // Voice, per scene: missing / changed (its text, voice or speed differs
    // from what it was voiced with) / ok. A scene's voice and speed are its
    // own ("voice", "speed" in voiceover.json), else the video's default -
    // the one it was last voiced with. voiced.json from before per-scene
    // settings has only the text; those scenes used the default.
    let start = 0;
    const scenes = script.scenes.map((s) => {
      const wav = path.join(voDir, `${s.key}.wav`);
      const seconds = durations[s.key];
      const record = voiced?.scenes?.[s.key];
      const voicedWith = record === undefined ? null : typeof record === "string" ? { text: record, voice: voiced.voice, speed: voiced.speed } : record;
      const wanted = { voice: s.voice ?? voiced?.voice, speed: s.speed ?? voiced?.speed };
      let voice = "ok";
      if (seconds === undefined || !exists(wav)) voice = "missing";
      else if (voicedWith) voice = voicedWith.text === spokenText(s, script) && voicedWith.voice === wanted.voice && voicedWith.speed === wanted.speed ? "ok" : "changed";
      else if (mtime(wav) < scriptTime) voice = "changed";
      const voFrames = Math.ceil((seconds ?? Math.max(2, s.text.length / 15)) * FPS); // same estimate as sceneFrames()
      const frames = LEAD + voFrames + TAIL + Math.round((s.hold ?? 0) * FPS);
      // A scene has a picture once the scene code names its key (`hook: Hook` in `scenes`); until then it shows its words.
      const built = new RegExp(`[{,\\s]${s.key}\\s*[:,}]`).test(source);
      // `voice` is the scene's voicing status here; its own settings travel as `own`.
      const own = { ...(s.voice !== undefined ? { voice: s.voice } : {}), ...(s.speed !== undefined ? { speed: s.speed } : {}) };
      const scene = {
        ...s,
        own,
        voicedWith: voicedWith && exists(wav) ? { voice: voicedWith.voice, speed: voicedWith.speed } : null,
        // Hebrew: how the voice read the WAV there now (Hebrew letters with
        // niqqud, and IPA), to check words and fix them from the page.
        reading: voicedWith?.readAs && exists(wav) ? { readAs: voicedWith.readAs, ipa: voicedWith.ipa ?? "", unread: voicedWith.unread ?? null, words: readingWords(voicedWith, s, script) } : null,
        built,
        seconds: seconds ?? null,
        estimate: seconds === undefined,
        voice,
        start,
        frames,
        wav: exists(wav) ? `/vo/${id}/${s.key}.wav?t=${Math.round(mtime(wav))}` : null,
      };
      delete scene.speed;
      start += frames;
      return scene;
    });
    const totalFrames = start;

    // Captured screens.
    const capturesFile = path.join(dir, "captures.json");
    const captureList = readJson(capturesFile, null);
    const captures = (Array.isArray(captureList) ? captureList : []).map((c) => {
      const png = path.join(screensDir(id), `${c.name}.png`);
      const meta = readJson(path.join(screensDir(id), `${c.name}.json`), null);
      return {
        name: c.name,
        url: c.url ?? c.readme,
        // A local README newer than its screenshot means the capture is out of date.
        source: c.readme && !/^https?:/i.test(c.readme) ? mtime(path.resolve(root, c.readme)) : 0,
        png: exists(png) ? `/screens/${id}/${c.name}.png?t=${Math.round(mtime(png))}` : null,
        time: mtime(png) || null,
        meta,
      };
    });

    // Inputs to the picture: newer than a check or a render means it's out of date.
    const inputs = Math.max(newest(dir), newest(voDir), newest(screensDir(id)), newest(abs("src", "shared")));
    const check = readJson(path.join(stateDir(id), "check.json"), null);
    const mp4 = ["mp4", "webm"].map((x) => abs("dist", `${id}.${x}`)).find(exists);
    const render = mp4 ? { file: `/api/file/dist/${path.basename(mp4)}?t=${Math.round(mtime(mp4))}`, poster: exists(abs("dist", `${id}.jpg`)) ? `/api/file/dist/${id}.jpg?t=${Math.round(mtime(abs("dist", `${id}.jpg`)))}` : null, time: mtime(mp4), bytes: fs.statSync(mp4).size } : null;

    const anyMissing = scenes.some((s) => s.voice === "missing");
    const anyChanged = scenes.some((s) => s.voice === "changed");
    const stages = {
      script: scenes.length ? "ok" : "todo",
      voice: anyMissing ? "todo" : anyChanged ? "stale" : "ok",
      screens: !captureList ? "none" : captures.some((c) => !c.png) ? "todo" : captures.some((c) => c.time < Math.max(mtime(capturesFile), c.source)) ? "stale" : "ok",
      code: registered && component ? "ok" : "todo",
      check: !check ? "todo" : check.time < inputs ? "stale" : check.ok ? "ok" : "failed",
      render: !render ? "todo" : render.time < inputs ? "stale" : "ok",
    };

    const draft = !scenes.some((s) => s.built);
    const title = typeof script.title === "string" && script.title.trim() ? script.title.trim() : null;
    const info = { id, title, folder: cleanFolder(script.folder) || null, lang: script.lang ?? "en", captions: script.captions !== false, voices: voicesFor(script.lang), draft, scenes: full ? scenes : undefined, sceneCount: scenes.length, builtCount: scenes.filter((s) => s.built).length, seconds: totalFrames / FPS, estimated: scenes.some((s) => s.estimate), stages, poster: render?.poster ?? null, registered, component: component ? `${shown(dir)}/${component}` : null };
    if (!full) return info;
    // Hebrew: the words every scene reads with fixed sounds - the video's own
    // ("sounds" in voiceover.json) and the shared list.
    const hebrewSounds = script.lang === "he" ? { sounds: script.sounds ?? {}, sharedSounds } : {};
    const shots = readJson(path.join(dir, "shots.json"), null);
    const shotDir = abs("dist", id, "shots");
    return {
      ...info,
      ...hebrewSounds,
      totalFrames,
      voice: voiced ? { voice: voiced.voice, speed: voiced.speed } : null,
      captures,
      check,
      describe: readJson(path.join(stateDir(id), "describe.json"), null),
      render,
      shots: shots ? (exists(shotDir) ? fs.readdirSync(shotDir).filter((f) => f.endsWith(".jpg")).map((f) => `/api/file/dist/${id}/shots/${f}?t=${Math.round(mtime(path.join(shotDir, f)))}`) : []) : null,
    };
  }

  // ---- jobs: one at a time, output streamed to the page ----
  const jobs = [];
  let nextJob = 1;
  let running = null;

  function command(cmd, id, o = {}) {
    const node = (script, ...a) => [process.execPath, [path.join(root, "scripts", script), ...a]];
    const keys = new Set(id ? readJson(path.join(videoDir(id), "voiceover.json"), { scenes: [] }).scenes.map((s) => s.key) : []);
    const extra = [];
    switch (cmd) {
      case "voice": {
        if (o.voice !== undefined) {
          const lang = readJson(path.join(videoDir(id), "voiceover.json"), {}).lang;
          if (!voicesFor(lang).includes(o.voice)) throw new Error(`unknown voice ${o.voice}`);
          extra.push("--voice", o.voice);
        }
        if (o.speed !== undefined) {
          const s = Number(o.speed);
          if (!(s >= 0.5 && s <= 2)) throw new Error("speed must be between 0.5 and 2");
          extra.push("--speed", String(s));
        }
        if (o.only?.length) {
          if (!o.only.every((k) => keys.has(k))) throw new Error("unknown scene");
          extra.push("--only", o.only.join(","));
        }
        return node("tts-kokoro.mjs", id, ...extra);
      }
      case "voice-samples":
        return node("tts-kokoro.mjs", "--samples");
      case "capture":
        if (o.only) {
          if (!/^[\w-]+$/.test(o.only)) throw new Error("bad capture name");
          extra.push("--only", o.only);
        }
        return node("capture.mjs", id, ...extra);
      case "check":
        if (o.describe) extra.push("--describe");
        if (o.scene) {
          if (!keys.has(o.scene)) throw new Error("unknown scene");
          extra.push("--scene", o.scene);
        }
        return node("check.mjs", id, ...extra);
      case "publish":
        if (o.hardware) extra.push("--hardware");
        if (o.fresh) extra.push("--fresh");
        return node("publish.mjs", id, ...extra);
      case "shots":
        return node("shots.mjs", id);
      case "typecheck":
        return [process.execPath, [path.join(root, "node_modules", "typescript", "bin", "tsc")]];
      default:
        throw new Error(`unknown command ${cmd}`);
    }
  }

  const summary = (j) => ({ n: j.n, cmd: j.cmd, id: j.id, label: j.label, status: j.status, code: j.code, progress: j.progress, queued: j.queued, started: j.started, ended: j.ended });

  function addJob(cmd, id, options = {}, chain = null) {
    if (id !== undefined && (!ID.test(id) || !exists(path.join(videoDir(id), "voiceover.json")))) throw new Error(`no video ${id}`);
    if (cmd === "make") return makeVideo(id);
    const [bin, args] = command(cmd, id, options);
    const label = ["npm run", cmd === "voice-samples" ? "voice-samples" : cmd, ...(args.length > 1 ? ["--", ...args.slice(1)] : [])].join(" ");
    const job = { n: nextJob++, cmd, id, options, bin, args, label, status: "queued", log: "", partial: "", progress: null, queued: Date.now(), chain };
    jobs.push(job);
    if (jobs.length > 50) jobs.splice(0, jobs.length - 50);
    send("job", summary(job));
    runNext();
    return job;
  }

  /**
   * "Make the video": everything that's left, in order - voice the scenes
   * that changed, capture the website if it's out of date, check, render.
   * A failed voice or capture stops the rest; layout problems don't stop
   * the render (they're listed on the Video tab).
   */
  let nextChain = 1;
  function makeVideo(id) {
    const info = videoInfo(id, true);
    const chain = nextChain++;
    const keys = info.scenes.filter((s) => s.voice !== "ok").map((s) => s.key);
    const vo = info.voice ? { voice: info.voice.voice, speed: info.voice.speed } : {};
    const steps = [];
    if (keys.length) steps.push(["voice", info.voice && keys.length < info.scenes.length ? { ...vo, only: keys } : vo]);
    if (info.stages.screens === "todo" || info.stages.screens === "stale") steps.push(["capture", {}]);
    steps.push(["check", {}], ["publish", {}]);
    const added = steps.map(([cmd, o]) => addJob(cmd, id, o, { n: chain, stops: cmd === "voice" || cmd === "capture" }));
    return added[0];
  }

  function appendLog(job, text) {
    // Progress lines end in \r - keep only the latest one, show it as progress.
    const lines = (job.partial + text).split("\n");
    job.partial = lines.pop();
    const done = lines.map((l) => l.split("\r").filter(Boolean).pop() ?? "").join("\n");
    const m = [...(job.partial + text).matchAll(/frame (\d+)\/(\d+)/g)].pop();
    if (m) job.progress = Number(m[1]) / Number(m[2]);
    if (lines.length) {
      const add = done + "\n";
      job.log = (job.log + add).slice(-400_000);
      send("log", { n: job.n, text: add });
    }
    if (m) send("job", summary(job));
  }

  function runNext() {
    if (running) return;
    const job = jobs.find((j) => j.status === "queued");
    if (!job) return;
    running = job;
    job.status = "running";
    job.started = Date.now();
    send("job", summary(job));
    const child = spawn(job.bin, job.args, { cwd: root, env: { ...process.env, FORCE_COLOR: "0" }, windowsHide: true });
    job.child = child;
    child.stdout.on("data", (d) => appendLog(job, d.toString()));
    child.stderr.on("data", (d) => appendLog(job, d.toString()));
    child.on("error", (e) => appendLog(job, `${e.message}\n`));
    child.on("close", (code) => {
      if (job.partial) appendLog(job, "\n");
      job.code = code;
      job.ended = Date.now();
      job.status = job.status === "cancelling" ? "cancelled" : code === 0 ? "ok" : "failed";
      delete job.child;
      if (job.cmd === "check" && job.status !== "cancelled") {
        fs.mkdirSync(stateDir(job.id), { recursive: true });
        const result = { ok: code === 0, code, time: job.started, scene: job.options.scene ?? null, output: job.log };
        fs.writeFileSync(path.join(stateDir(job.id), job.options.describe ? "describe.json" : "check.json"), JSON.stringify(result));
      }
      send("job", summary(job));
      if (job.status === "failed" && job.chain?.stops) {
        for (const j of jobs) {
          if (j.chain?.n !== job.chain.n || j.status !== "queued") continue;
          j.status = "cancelled";
          j.log = `Skipped: ${job.label} failed.
`;
          send("job", summary(j));
          send("log", { n: j.n, text: j.log });
        }
      }
      if (job.id) changed(job.id);
      else changed("*");
      running = null;
      runNext();
    });
  }

  // ---- writing files ----
  function saveVoiceover(id, body) {
    const file = path.join(videoDir(id), "voiceover.json");
    const old = readJson(file, null);
    if (!old) throw new Error(`no video ${id}`);
    if (!Array.isArray(body.scenes) || !body.scenes.length) throw new Error("a video needs at least one scene");
    const seen = new Set();
    const scenes = body.scenes.map((s) => {
      if (!KEY.test(s.key ?? "")) throw new Error(`scene key "${s.key}": letters, digits, - and _ only, starting with a letter`);
      if (seen.has(s.key)) throw new Error(`scene key "${s.key}" is used twice`);
      seen.add(s.key);
      const text = String(s.text ?? "").replace(/\s+/g, " ").trim();
      if (!text) throw new Error(`scene "${s.key}" has no text`);
      const out = { key: s.key, text };
      if (s.caption && String(s.caption).trim()) out.caption = String(s.caption).replace(/\s+/g, " ").trim();
      // The scene's own voice and speed (none: the video's default).
      if (s.voice !== undefined && s.voice !== null && s.voice !== "") {
        if (!voicesFor(old.lang).includes(s.voice)) throw new Error(`scene "${s.key}": unknown voice ${s.voice}`);
        out.voice = s.voice;
      }
      if (s.speed !== undefined && s.speed !== null) {
        const sp = Math.round(Number(s.speed) * 100) / 100;
        if (!(sp >= 0.5 && sp <= 2)) throw new Error(`scene "${s.key}": speed must be between 0.5 and 2`);
        out.speed = sp;
      }
      // Measured sentence starts only stay valid while the text is the same.
      const before = old.scenes.find((o) => o.key === s.key);
      // The silent hold at the end (e.g. under a YouTube end screen) stays.
      if (before?.hold !== undefined) out.hold = before.hold;
      if (before?.starts && before.text === text) out.starts = before.starts;
      // The respelling the Hebrew voice reads ("say"): the page sends it. One
      // left as it was on a scene whose text changed no longer matches the
      // text, so it is dropped; one edited along with the text stays.
      const say = typeof s.say === "string" ? s.say.replace(/\s+/g, " ").trim() : "";
      if (say && say !== text && (before?.text === text || say !== before?.say)) out.say = say;
      return out;
    });
    const eol = fs.readFileSync(file, "utf8").includes("\r\n") ? "\r\n" : "\n";
    fs.writeFileSync(file, (JSON.stringify({ ...old, scenes }, null, 2) + "\n").replace(/\n/g, eol));
  }

  /**
   * The folder a video is listed in, in the dashboard and the studio:
   * "folder" in voiceover.json, kept right after "title" (no key when
   * unfiled). "/" nests folders ("Series/Part one").
   */
  function setFolder(id, folder) {
    const file = path.join(videoDir(id), "voiceover.json");
    const old = readJson(file, null);
    if (!old) throw new Error(`no video ${id}`);
    const name = cleanFolder(folder);
    const { folder: _, ...rest } = old;
    const next = {};
    for (const [k, val] of Object.entries(rest)) {
      if (k === "scenes" && name && !("folder" in next)) next.folder = name;
      next[k] = val;
      if (k === "title" && name) next.folder = name;
    }
    if (name && !("folder" in next)) next.folder = name;
    const eol = fs.readFileSync(file, "utf8").includes("\r\n") ? "\r\n" : "\n";
    fs.writeFileSync(file, (JSON.stringify(next, null, 2) + "\n").replace(/\n/g, eol));
  }

  /** Puts these videos (everything in one folder) in this order, in videos/order.json. */
  function setOrder(ids) {
    const all = new Set(videoIds());
    if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length || ids.some((id) => !all.has(id))) throw new Error("ids: a list of videos, each one once");
    // Ids of deleted videos drop out here too.
    const rest = videoOrder().filter((id) => all.has(id) && !ids.includes(id));
    fs.mkdirSync(VIDEOS_DIR, { recursive: true });
    fs.writeFileSync(ORDER_FILE, JSON.stringify([...rest, ...ids], null, 2) + "\n");
  }

  /**
   * A Hebrew video's own word sounds: "sounds" in voiceover.json, word ->
   * sounds (IPA), read wherever the word appears (scripts/lib/spoken.mjs).
   * "" turns a word of the shared list off for this video. No key when empty.
   */
  function setSounds(id, sounds) {
    const file = path.join(videoDir(id), "voiceover.json");
    const old = readJson(file, null);
    if (!old) throw new Error(`no video ${id}`);
    if (old.lang !== "he") throw new Error("word sounds are for Hebrew videos");
    if (!sounds || typeof sounds !== "object" || Array.isArray(sounds)) throw new Error("sounds: word -> sounds");
    const clean = {};
    for (const [w, ipa] of Object.entries(sounds)) {
      const word = String(w).replace(/\s+/g, " ").trim();
      if (!word) continue;
      if (!/[\u05D0-\u05EA]/.test(word)) throw new Error(`"${word}": only Hebrew words`);
      if (typeof ipa !== "string") throw new Error(`"${word}": sounds must be text`);
      if (/[\[\]]/.test(ipa) || /[\[\]]/.test(word)) throw new Error(`"${word}": no [ or ] - write the sounds alone`);
      clean[word] = ipa.trim();
    }
    // Kept just before "scenes", where it is written by hand too.
    const { sounds: _, ...rest } = old;
    const next = {};
    for (const [k, val] of Object.entries(rest)) {
      if (k === "scenes" && Object.keys(clean).length) next.sounds = clean;
      next[k] = val;
    }
    if (Object.keys(clean).length && !("sounds" in next)) next.sounds = clean;
    const eol = fs.readFileSync(file, "utf8").includes("\r\n") ? "\r\n" : "\n";
    fs.writeFileSync(file, (JSON.stringify(next, null, 2) + "\n").replace(/\n/g, eol));
  }

  /** Subtitles on or off for the whole video: "captions": false in voiceover.json (no key when on). */
  function setCaptions(id, on) {
    if (typeof on !== "boolean") throw new Error("captions: true or false");
    const file = path.join(videoDir(id), "voiceover.json");
    const old = readJson(file, null);
    if (!old) throw new Error(`no video ${id}`);
    const { captions, ...rest } = old;
    const next = on ? rest : { ...rest, captions: false };
    const eol = fs.readFileSync(file, "utf8").includes("\r\n") ? "\r\n" : "\n";
    fs.writeFileSync(file, (JSON.stringify(next, null, 2) + "\n").replace(/\n/g, eol));
  }

  /**
   * A new video, ready for the Voice step: videos/<id>/ (gitignored) with its
   * narration (one scene per paragraph), an empty durations.json (`npm run
   * voice` fills it), a component with no scenes yet - every scene shows its
   * words until Claude Code draws it - and the index.tsx src/Root.tsx finds
   * it by.
   */
  function createVideo(b) {
    const id = String(b.id ?? "");
    if (!ID.test(id)) throw new Error("name: lowercase letters, digits and dashes, starting with a letter or digit");
    const dir = path.join(VIDEOS_DIR, id);
    if (exists(dir) || exists(abs("src", id)) || exists(abs("public", "screens", id))) throw new Error(`"${id}" is already taken`);
    const paragraphs = String(b.text ?? "")
      .split(/\r?\n\s*\r?\n/)
      .map((t) => t.replace(/\s+/g, " ").trim())
      .filter(Boolean);
    if (!paragraphs.length) throw new Error("write what the video says - one paragraph per scene");
    const scenes = paragraphs.map((text, i) => ({ key: `scene${i + 1}`, text }));
    // The name as typed ("How DNS works"); the id is its slug.
    const title = String(b.title ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
    const lang = b.lang ?? "en";
    if (!LANGS.includes(lang)) throw new Error(`unknown language ${lang}`);

    const pascal = (/^\d/.test(id) ? "Video-" + id : id).split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("");
    const component = [
      `import React from "react";`,
      `import { ExplainerVideo } from "../../src/shared/ExplainerVideo";`,
      `import durations from "./durations.json";`,
      `import script from "./voiceover.json";`,
      ``,
      `// Made in the dashboard. Every scene shows its words until it has a picture:`,
      `// add one component per scene to \`scenes\`, mapped by its key.`,
      `export const ${pascal}: React.FC = () => <ExplainerVideo script={script} durations={durations} scenes={{}} />;`,
      ``,
    ].join("\n");

    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "voiceover.json"), JSON.stringify({ id, ...(title && { title }), ...(lang !== "en" && { lang }), scenes }, null, 2) + "\n");
    fs.writeFileSync(path.join(dir, "durations.json"), "{}\n");
    fs.writeFileSync(path.join(dir, `${pascal}.tsx`), component);
    fs.writeFileSync(path.join(dir, "index.tsx"), `// src/Root.tsx lists this video by this file.\nexport { ${pascal} as default } from "./${pascal}";\n`);
    return { id };
  }

  // ---- HTTP ----
  const local = (req) => {
    const ip = req.socket.remoteAddress ?? "";
    const host = (req.headers.host ?? "").replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
    return ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ip) && ["localhost", "127.0.0.1", "::1"].includes(host);
  };
  const json = (res, status, data) => {
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify(data));
  };
  const body = (req) =>
    new Promise((resolve, reject) => {
      let s = "";
      req.on("data", (d) => {
        s += d;
        if (s.length > 2_000_000) reject(new Error("too large"));
      });
      req.on("end", () => {
        try {
          resolve(s ? JSON.parse(s) : {});
        } catch {
          reject(new Error("bad JSON"));
        }
      });
    });

  function sendFile(req, res, file) {
    const types = { ".mp4": "video/mp4", ".webm": "video/webm", ".jpg": "image/jpeg", ".png": "image/png", ".wav": "audio/wav", ".txt": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8" };
    const size = fs.statSync(file).size;
    const type = types[path.extname(file)] ?? "application/octet-stream";
    const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      const start = range[1] ? Number(range[1]) : size - Number(range[2]);
      const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 });
      fs.createReadStream(file, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
      fs.createReadStream(file).pipe(res);
    }
  }

  async function handle(req, res, next) {
    const url = new URL(req.url, "http://localhost");
    const p = url.pathname;
    if (p === "/app" || p === "/app/") {
      if (!local(req)) return json(res, 403, { error: "local only" });
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      // Served as-is (no Vite client): the dashboard must not reload when files change.
      return res.end(PAGE);
    }
    if (!p.startsWith("/api/")) return next();
    if (!local(req)) return json(res, 403, { error: "local only" });
    if (req.method !== "GET" && req.headers["x-explainer"] !== "1") return json(res, 403, { error: "missing X-Explainer header" });
    try {
      let m;
      if (p === "/api/events") {
        res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
        res.write("retry: 2000\n\n");
        clients.add(res);
        req.on("close", () => clients.delete(res));
        return;
      }
      if (p === "/api/videos" && req.method === "GET") return json(res, 200, { videos: videoIds().map((id) => videoInfo(id)), voices: VOICES, root });
      if (p === "/api/order" && req.method === "PUT") {
        setOrder((await body(req)).ids);
        changed("order");
        return json(res, 200, { ok: true });
      }
      if (p === "/api/videos" && req.method === "POST") {
        const made = createVideo(await body(req));
        changed(made.id);
        return json(res, 200, made);
      }
      if ((m = p.match(/^\/api\/videos\/([^/]+)$/)) && ID.test(m[1]) && exists(path.join(videoDir(m[1]), "voiceover.json"))) return json(res, 200, videoInfo(m[1], true));
      // Tokens and price of the Claude Code requests that worked on this video (read-only, from the local logs).
      if ((m = p.match(/^\/api\/videos\/([^/]+)\/stats$/)) && req.method === "GET" && ID.test(m[1])) {
        const r = workReport({ repo: root, id: m[1] });
        return json(res, 200, { ...r, requests: r.requests.map(({ session, ...rest }) => rest) });
      }
      if ((m = p.match(/^\/api\/videos\/([^/]+)\/voiceover$/)) && req.method === "PUT" && ID.test(m[1])) {
        saveVoiceover(m[1], await body(req));
        changed(m[1]);
        return json(res, 200, { ok: true });
      }
      if ((m = p.match(/^\/api\/videos\/([^/]+)\/folder$/)) && req.method === "PUT" && ID.test(m[1])) {
        setFolder(m[1], (await body(req)).folder);
        changed(m[1]);
        return json(res, 200, { ok: true });
      }
      if ((m = p.match(/^\/api\/videos\/([^/]+)\/sounds$/)) && req.method === "PUT" && ID.test(m[1])) {
        setSounds(m[1], (await body(req)).sounds);
        changed(m[1]);
        return json(res, 200, { ok: true });
      }
      if ((m = p.match(/^\/api\/videos\/([^/]+)\/captions$/)) && req.method === "PUT" && ID.test(m[1])) {
        setCaptions(m[1], (await body(req)).captions);
        changed(m[1]);
        return json(res, 200, { ok: true });
      }
      if (p === "/api/jobs" && req.method === "GET") return json(res, 200, { jobs: jobs.map((j) => ({ ...summary(j), log: j.log })) });
      if (p === "/api/jobs" && req.method === "POST") {
        const b = await body(req);
        return json(res, 200, summary(addJob(b.cmd, b.id, b.options ?? {})));
      }
      if ((m = p.match(/^\/api\/jobs\/(\d+)\/cancel$/)) && req.method === "POST") {
        const job = jobs.find((j) => j.n === Number(m[1]));
        if (job?.status === "queued") {
          job.status = "cancelled";
          send("job", summary(job));
        } else if (job?.status === "running") {
          job.status = "cancelling";
          job.child?.kill();
        }
        return json(res, 200, { ok: true });
      }
      if (p === "/api/voice-samples") {
        const dir = abs("out", "voice-samples");
        return json(res, 200, { samples: exists(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".wav")).map((f) => ({ voice: f.replace(/\.wav$/, ""), url: `/api/file/out/voice-samples/${f}?t=${Math.round(mtime(path.join(dir, f)))}` })) : [] });
      }
      if ((m = p.match(/^\/api\/file\/((?:dist|out)\/.+)$/))) {
        // Only rendered output, never anything outside dist/ and out/.
        const f = path.resolve(root, decodeURIComponent(m[1]));
        const allowed = [abs("dist"), abs("out")].some((d) => f.startsWith(d + path.sep));
        if (!allowed || !exists(f) || !fs.statSync(f).isFile()) return json(res, 404, { error: "not found" });
        return sendFile(req, res, f);
      }
      return json(res, 404, { error: "not found" });
    } catch (e) {
      return json(res, 400, { error: e.message });
    }
  }

  return { handle, fileChanged };
}

const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>GenScene</title>
    <link rel="icon" href="data:," />
    <link rel="stylesheet" href="/node_modules/@fontsource/inter/400.css" />
    <link rel="stylesheet" href="/node_modules/@fontsource/inter/600.css" />
    <link rel="stylesheet" href="/node_modules/@fontsource/inter/700.css" />
  </head>
  <body style="margin: 0">
    <div id="root"></div>
    <script type="module" src="/src/app/main.tsx"></script>
  </body>
</html>
`;
