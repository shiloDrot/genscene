// Voiceover with Kokoro (open-weight TTS, runs locally on the CPU - no key).
// A Hebrew video ("lang": "he" in voiceover.json) is voiced instead by Piper
// "Noa" (he_noa, scripts/tts-hebrew.py) or a BlueTTS voice (he_blue_<name>,
// scripts/tts-hebrew-blue.py) - set up once with `npm run setup-hebrew`
// (`-- --blue` for BlueTTS). See docs/hebrew.md.
//
//   node scripts/tts-kokoro.mjs how-a-cache-works [--voice af_heart] [--speed 1]
//   node scripts/tts-kokoro.mjs how-a-cache-works --only hit       # or --only hit,miss
//   node scripts/tts-kokoro.mjs --samples        # one short clip per voice, to compare
//   node scripts/tts-kokoro.mjs --samples --lang he   # the same for the Hebrew voices set up
//
// Writes public/vo/<id>/<scene>.wav and src/<id>/durations.json - the same
// contract every voice script must follow, so the video re-times itself to the new audio.
// The model (~330 MB) is downloaded on first run and cached.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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
  for (const v of ready) for await (const r of voiceHebrew(v, [{ key: v, text, out: path.join(outDir, `${v}.wav`) }])) console.log(`out/voice-samples/he/${r.key}.wav`);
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

const script = JSON.parse(fs.readFileSync(path.join(root, "src", id, "voiceover.json"), "utf8"));
const outDir = path.join(root, "public", "vo", id);
fs.mkdirSync(outDir, { recursive: true });
const hebrew = script.lang === "he";
if (script.lang && !["en", "he"].includes(script.lang)) throw new Error(`src/${id}/voiceover.json: no voice for language "${script.lang}" (en, he)`);
voice ??= hebrew ? "he_noa" : "af_heart";
if (hebrew && !HE_VOICES.includes(voice)) throw new Error(`no Hebrew voice ${voice} (have: ${HE_VOICES.join(", ")})`);
if (!hebrew && HE_VOICES.includes(voice)) throw new Error(`${voice} is a Hebrew voice; src/${id}/voiceover.json has no "lang": "he"`);
if (!hebrew) await loadKokoro();

// Kokoro silently drops whatever is past ~510 tokens, so a long scene is
// voiced in sentence groups and joined. Short scenes (most of them) are voiced
// in one go, exactly as before.
// 350 was still too long: a 272-char group lost the end of its last sentence
// (seen in practice), so keep groups short.
const MAX_CHARS = 200;
const say = async (text) => {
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

const durationsFile = path.join(root, "src", id, "durations.json");
const durations = only ? JSON.parse(fs.readFileSync(durationsFile, "utf8")) : {};
// public/vo/<id>/voiced.json records the text each WAV was made from, so the
// dashboard can tell which scenes changed since they were voiced.
const voicedFile = path.join(outDir, "voiced.json");
const voiced = (only && fs.existsSync(voicedFile) && JSON.parse(fs.readFileSync(voicedFile, "utf8"))) || { scenes: {} };
for (const k of only ?? []) if (!script.scenes.some((s) => s.key === k)) throw new Error(`no scene "${k}" in src/${id}/voiceover.json`);
const todo = script.scenes.filter((s) => !only || only.includes(s.key));
if (hebrew) {
  // One Python process voices every scene (the model loads once) and prints
  // one JSON line per scene, with the sounds (IPA) it read - to check a word
  // and, when one is wrong, respell it in the scene's "say".
  for await (const r of voiceHebrew(voice, todo.map((s) => ({ key: s.key, text: s.say ?? s.text, out: path.join(outDir, `${s.key}.wav`) })))) {
    const scene = todo.find((s) => s.key === r.key);
    durations[r.key] = Math.round(r.seconds * 100) / 100;
    voiced.scenes[r.key] = scene.say ?? scene.text;
    console.log(`${r.key}: ${durations[r.key]}s`);
    console.log(`  read as: ${r.phonemes}`);
    if (r.unread) console.log(`  WARNING: Noa can't read ${r.unread} - write numbers and English words in Hebrew letters (or use a he_blue_ voice)`);
  }
} else {
  for (const { key, text } of todo) {
    const audio = await say(text);
    audio.save(path.join(outDir, `${key}.wav`));
    durations[key] = Math.round((audio.audio.length / audio.sampling_rate) * 100) / 100;
    voiced.scenes[key] = text;
    console.log(`${key}: ${durations[key]}s`);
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
async function* voiceHebrew(voice, items) {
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
