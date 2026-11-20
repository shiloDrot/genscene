// Voiceover with Kokoro (open-weight TTS, runs locally on the CPU - no key).
//
//   node scripts/tts-kokoro.mjs how-a-cache-works [--voice af_heart] [--speed 1]
//   node scripts/tts-kokoro.mjs how-a-cache-works --only hit       # or --only hit,miss
//   node scripts/tts-kokoro.mjs --samples        # one short clip per voice, to compare
//
// Writes public/vo/<id>/<scene>.wav and src/<id>/durations.json - the same
// contract every voice script must follow, so the video re-times itself to the new audio.
// The model (~330 MB) is downloaded on first run and cached.
import { KokoroTTS } from "kokoro-js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const voice = flag("voice", "af_heart");
const speed = Number(flag("speed", "1"));
// --only <scene>[,<scene>...]: re-voice those scenes and keep the others' WAVs and durations.
const only = flag("only")?.split(",");

const tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
  dtype: "fp32",
  device: "cpu",
});

if (args.includes("--samples")) {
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
for (const { key, text } of script.scenes) {
  if (only && !only.includes(key)) continue;
  const audio = await say(text);
  audio.save(path.join(outDir, `${key}.wav`));
  durations[key] = Math.round((audio.audio.length / audio.sampling_rate) * 100) / 100;
  voiced.scenes[key] = text;
  console.log(`${key}: ${durations[key]}s`);
}
fs.writeFileSync(durationsFile, JSON.stringify(durations, null, 2) + "\n");
fs.writeFileSync(voicedFile, JSON.stringify({ ...voiced, voice, speed }, null, 2) + "\n");
const total = Object.values(durations).reduce((a, b) => a + b, 0);
console.log(`voice ${voice}, speed ${speed}: ${total.toFixed(1)}s of speech`);
