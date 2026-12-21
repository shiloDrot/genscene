// Voiceover with Kokoro (open-weight TTS, runs locally on the CPU - no key).
// A Hebrew video ("lang": "he" in voiceover.json) is voiced instead by Piper
// "Noa" (he_noa, scripts/tts-hebrew.py) or a BlueTTS voice (he_blue_<name>,
// scripts/tts-hebrew-blue.py) - set up once with `npm run setup-hebrew`
// (`-- --blue` for BlueTTS). See docs/hebrew.md.
//
//   node scripts/tts-kokoro.mjs how-a-cache-works [--voice af_heart] [--speed 1]
//   node scripts/tts-kokoro.mjs how-a-cache-works --only hit       # or --only hit,miss
//
// --voice and --speed are the video's defaults. A scene can have its own
// "voice" and/or "speed" in voiceover.json, which win over them.
//   node scripts/tts-kokoro.mjs --samples        # one short clip per voice, to compare
//   node scripts/tts-kokoro.mjs --samples --lang he   # the same for the Hebrew voices set up
//
// Writes public/vo/<id>/<scene>.wav and videos/<id>/durations.json - the same
// contract every voice script must follow, so the video re-times itself to the new audio.
// The model (~330 MB) is downloaded on first run and cached.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ipaToHebrew } from "./lib/ipa-hebrew.mjs";
import { spokenText } from "./lib/spoken.mjs";
import { shown, videoDir } from "./lib/paths.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
let voice = flag("voice");
const speed = Number(flag("speed", "1"));
// --only <scene>[,<scene>...]: re-voice those scenes and keep the others' WAVs and durations.
const only = flag("only")?.split(",");

// The Hebrew voices: Piper Noa, then BlueTTS's (the names in tools/blue/voices).
const BLUE_VOICES = ["maya", "noa", "lily", "tamar", "shira", "yael", "emma", "sara", "adam", "daniel", "david", "jonathan", "ethan", "michael", "ariel"];
const HE_VOICES = ["he_noa", ...BLUE_VOICES.map((v) => `he_blue_${v}`)];
const tools = path.join(root, "tools");
const blueBundle = path.join(tools, "blue");

// English Kokoro, loaded only when needed (a Hebrew video never loads it).
let tts;
const loadKokoro = async () => {
  const { KokoroTTS } = await import("kokoro-js");
  tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "fp32", device: "cpu" });
};

if (args.includes("--samples") && flag("lang") === "he") {
  // One clip per Hebrew voice that is set up, into out/voice-samples/he/.
  const outDir = path.join(root, "out", "voice-samples", "he");
  fs.mkdirSync(outDir, { recursive: true });
  const text = "מטמון שומר עותק של תשובות איטיות קרוב אליך. בפעם השנייה, התשובה חוזרת מיד.";
  const ready = HE_VOICES.filter((v) => (v === "he_noa" ? fs.existsSync(path.join(tools, "piper-voices")) : fs.existsSync(blueBundle)));
  if (!ready.length) {
    console.error("No Hebrew voice is set up: npm run setup-hebrew (and -- --blue) - see docs/hebrew.md.");
    process.exit(1);
  }
  for (const v of ready) for await (const r of voiceHebrew(v, [{ key: v, text, out: path.join(outDir, `${v}.wav`) }], speed)) console.log(`out/voice-samples/he/${r.key}.wav`);
  process.exit(0);
}

if (args.includes("--samples")) {
  voice ??= "af_heart";
  await loadKokoro();
  const outDir = path.join(root, "out", "voice-samples");
  fs.mkdirSync(outDir, { recursive: true });
  const text =
    "A cache keeps a copy of slow answers close by. Ask twice, and the second answer comes back almost at once.";
  for (const v of ["af_heart", "af_bella", "af_nicole", "am_michael", "am_fenrir", "bf_emma", "bm_george"]) {
    (await tts.generate(text, { voice: v, speed })).save(path.join(outDir, `${v}.wav`));
    console.log(`out/voice-samples/${v}.wav`);
  }
  process.exit(0);
}

const id = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1]?.startsWith("--") !== true);
if (!id) {
  console.error("usage: node scripts/tts-kokoro.mjs <video-id> [--voice af_heart] [--speed 1]");
  process.exit(1);
}

const script = JSON.parse(fs.readFileSync(path.join(videoDir(id), "voiceover.json"), "utf8"));
const outDir = path.join(root, "public", "vo", id);
fs.mkdirSync(outDir, { recursive: true });
const hebrew = script.lang === "he";
if (script.lang && !["en", "he"].includes(script.lang)) throw new Error(`${shown(videoDir(id))}/voiceover.json: no voice for language "${script.lang}" (en, he)`);
voice ??= hebrew ? "he_noa" : "af_heart";
if (hebrew && !HE_VOICES.includes(voice)) throw new Error(`no Hebrew voice ${voice} (have: ${HE_VOICES.join(", ")})`);
if (!hebrew && HE_VOICES.includes(voice)) throw new Error(`${voice} is a Hebrew voice; ${shown(videoDir(id))}/voiceover.json has no "lang": "he"`);
if (!hebrew) await loadKokoro();

// Kokoro silently drops whatever is past ~510 tokens, so a long scene is
// voiced in sentence groups and joined. Short scenes (most of them) are voiced
// in one go, exactly as before.
// 350 was still too long: a 272-char group lost the end of its last sentence
// (seen in practice), so keep groups short.
const MAX_CHARS = 200;
const say = async (text, voice, speed) => {
  if (text.length <= MAX_CHARS) return tts.generate(text, { voice, speed });
  const chunks = [];
  for (const s of text.match(/[^.!?]+[.!?]+["')]*\s*|[^.!?]+$/g)) {
    if (chunks.length && chunks.at(-1).length + s.length <= MAX_CHARS) chunks[chunks.length - 1] += s;
    else chunks.push(s);
  }
  const parts = [];
  for (const c of chunks) parts.push(await tts.generate(c.trim(), { voice, speed }));
  const joined = new Float32Array(parts.reduce((n, p) => n + p.audio.length, 0));
  let at = 0;
  for (const p of parts) {
    joined.set(p.audio, at);
    at += p.audio.length;
  }
  return new parts[0].constructor(joined, parts[0].sampling_rate);
};

const durationsFile = path.join(videoDir(id), "durations.json");
const durations = only ? JSON.parse(fs.readFileSync(durationsFile, "utf8")) : {};
// public/vo/<id>/voiced.json records what each WAV was made from (text, voice,
// speed) and the video's default voice and speed, so the dashboard can tell
// which scenes changed since they were voiced. (Older files have just the
// text per scene; those scenes used the default.)
const voicedFile = path.join(outDir, "voiced.json");
const voiced = (only && fs.existsSync(voicedFile) && JSON.parse(fs.readFileSync(voicedFile, "utf8"))) || { scenes: {} };
for (const k of only ?? []) if (!script.scenes.some((s) => s.key === k)) throw new Error(`no scene "${k}" in ${shown(videoDir(id))}/voiceover.json`);
const todo = script.scenes.filter((s) => !only || only.includes(s.key));
/** The voice and speed a scene is read with: its own, else the video's (--voice, --speed). */
const settingsOf = (scene) => {
  const v = scene.voice ?? voice;
  const sp = scene.speed ?? speed;
  if (typeof sp !== "number" || !(sp >= 0.5 && sp <= 2)) throw new Error(`scene "${scene.key}": speed must be between 0.5 and 2`);
  if (hebrew && !HE_VOICES.includes(v)) throw new Error(`scene "${scene.key}": no Hebrew voice ${v} (have: ${HE_VOICES.join(", ")})`);
  if (!hebrew && HE_VOICES.includes(v)) throw new Error(`scene "${scene.key}": ${v} is a Hebrew voice`);
  return { voice: v, speed: sp };
};
for (const s of todo) settingsOf(s); // fail before voicing anything
if (hebrew) {
  // One Python process per voice and speed voices those scenes (the model
  // loads once) and prints one JSON line per scene, with the sounds (IPA) it
  // read - to check a word and, when one is wrong, respell it in the scene's "say".
  const groups = new Map();
  for (const s of todo) {
    const { voice: v, speed: sp } = settingsOf(s);
    const k = `${v}|${sp}`;
    if (!groups.has(k)) groups.set(k, { voice: v, speed: sp, scenes: [] });
    groups.get(k).scenes.push(s);
  }
  for (const g of groups.values())
  for await (const r of voiceHebrew(g.voice, g.scenes.map((s) => ({ key: s.key, text: spokenText(s, script), out: path.join(outDir, `${s.key}.wav`) })), g.speed)) {
    const scene = todo.find((s) => s.key === r.key);
    durations[r.key] = Math.round(r.seconds * 100) / 100;
    const readAs = ipaToHebrew(r.phonemes, spokenText(scene, script));
    // The reading is kept too, so the dashboard can show it under the scene.
    voiced.scenes[r.key] = { text: spokenText(scene, script), voice: g.voice, speed: g.speed, readAs, ipa: r.phonemes, ...(r.unread && { unread: r.unread }) };
    console.log(`${r.key}: ${durations[r.key]}s`);
    console.log(`  read as: ${readAs}`);
    console.log(`  ipa:     ${r.phonemes}`);
    if (r.unread) console.log(`  WARNING: Noa can't read ${r.unread} - write numbers and English words in Hebrew letters (or use a he_blue_ voice)`);
  }
} else {
  for (const scene of todo) {
    const { key, text } = scene;
    const set = settingsOf(scene);
    const audio = await say(text, set.voice, set.speed);
    audio.save(path.join(outDir, `${key}.wav`));
    durations[key] = Math.round((audio.audio.length / audio.sampling_rate) * 100) / 100;
    voiced.scenes[key] = { text, ...set };
    console.log(`${key}: ${durations[key]}s${set.voice !== voice || set.speed !== speed ? ` (${set.voice}, ${set.speed}x)` : ""}`);
  }
}
fs.writeFileSync(durationsFile, JSON.stringify(durations, null, 2) + "\n");
fs.writeFileSync(voicedFile, JSON.stringify({ ...voiced, voice, speed }, null, 2) + "\n");
const total = Object.values(durations).reduce((a, b) => a + b, 0);
console.log(`voice ${voice}, speed ${speed}: ${total.toFixed(1)}s of speech`);

/**
 * Runs scripts/tts-hebrew.py (he_noa) or scripts/tts-hebrew-blue.py
 * (he_blue_<name>) on `items` ({ key, text, out }) and yields its results
 * ({ key, seconds, phonemes, unread }) as each scene is done.
 */
async function* voiceHebrew(voice, items, speed = 1) {
  const isBlue = voice.startsWith("he_blue_");
  const venv = path.join(tools, isBlue ? ".venv-blue" : ".venv-piper");
  const python = [path.join(venv, "Scripts", "python.exe"), path.join(venv, "bin", "python")].find((p) => fs.existsSync(p));
  let script, files, extra;
  if (isBlue) {
    const name = voice.slice("he_blue_".length);
    script = "tts-hebrew-blue.py";
    files = ["onnx/vocoder.onnx", "onnx/vector_estimator.int8.onnx", "frontend/renikud/model.onnx", `voices/${name}.json`].map((f) => path.join(blueBundle, f));
    extra = ["--bundle", blueBundle, "--voice", name];
  } else {
    const voiceFile = path.join(tools, "piper-voices", "he_IL-noa-medium.onnx");
    const g2pFile = path.join(tools, "piper-voices", "renikud.onnx");
    script = "tts-hebrew.py";
    files = [voiceFile, `${voiceFile}.json`, g2pFile];
    extra = ["--voice", voiceFile, "--g2p", g2pFile];
  }
  const setup = isBlue ? "npm run setup-hebrew -- --blue" : "npm run setup-hebrew";
  const missing = !python ? `its Python environment (${path.relative(root, venv)}) is missing` : !files.every((f) => fs.existsSync(f)) ? `its models (${isBlue ? "tools/blue/" : "tools/piper-voices/"}) haven't been downloaded` : null;
  if (missing) {
    console.error(`The Hebrew voice ${voice} is not set up: ${missing}.
Run ${setup} once - see docs/hebrew.md.`);
    process.exit(1);
  }
  const child = spawn(python, ["-I", "-X", "utf8", path.join(root, "scripts", script), ...extra, "--speed", String(speed)], {
    stdio: ["pipe", "pipe", "inherit"],
    // tts-hebrew-blue.py may read English words with Node (scripts/lib/phonemize-en.mjs).
    env: { ...process.env, NODE_BIN: process.execPath },
  });
  const exit = new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  child.stdin.end(JSON.stringify({ items }));
  let buf = "";
  for await (const chunk of child.stdout) {
    buf += chunk.toString("utf8");
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line.startsWith("{")) yield JSON.parse(line);
      else if (line) console.log(line);
    }
  }
  const code = await exit;
  if (code !== 0) throw new Error(`${script} failed (exit ${code})`);
}
