// A video's timeline, worked out from its voiceover.json and durations.json -
// for scripts that need to know when a scene starts or a phrase is spoken
// (shots.mjs, check.mjs) without rendering anything.
//
// These constants must match src/shared/theme.ts (FPS, LEAD, TAIL, WIDTH,
// HEIGHT, STAGE_HEIGHT) and sceneFrames() / sentenceFrames() in
// src/shared/ExplainerVideo.tsx - change them together.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { shown, videoDir } from "./paths.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export const FPS = 30;
export const LEAD = 6;
export const TAIL = 14;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const STAGE_HEIGHT = 900;

/** Same split as `sentences()` in theme.ts (Unicode sentence rules). */
const sentenceSegmenter = new Intl.Segmenter("en", { granularity: "sentence" });
export const sentences = (text) => {
  const parts = [...sentenceSegmenter.segment(text)].map((s) => s.segment.trim()).filter(Boolean);
  return parts.length ? parts : [text];
};

/**
 * Every scene of `id` with its absolute start frame, length, and the
 * absolute frame each sentence starts (measured `starts` when given,
 * otherwise the same character-count estimate as `beats()`).
 */
export function loadTimeline(id) {
  const read = (f) => {
    const file = path.join(videoDir(id), f);
    if (!fs.existsSync(file)) {
      const hint = f === "durations.json" ? ` - run npm run voice -- ${id}` : "";
      console.error(`no ${shown(videoDir(id))}/${f}${hint}`);
      process.exit(2);
    }
    return JSON.parse(fs.readFileSync(file, "utf8"));
  };
  const { scenes, captions } = read("voiceover.json");
  const durations = read("durations.json");
  let acc = 0;
  const list = scenes.map((s) => {
    if (durations[s.key] === undefined) throw new Error(`${id}: no duration for scene "${s.key}" - run npm run voice -- ${id}`);
    const voFrames = Math.ceil(durations[s.key] * FPS);
    const frames = LEAD + voFrames + TAIL + Math.round((s.hold ?? 0) * FPS); // same as sceneFrames()
    const parts = sentences(s.caption ?? s.text);
    const total = parts.reduce((n, p) => n + p.length, 0);
    let chars = 0;
    const starts =
      s.starts && s.starts.length === parts.length
        ? s.starts.map((t) => LEAD + Math.round(t * FPS))
        : parts.map((p) => {
            const f = LEAD + Math.round((chars / total) * voFrames);
            chars += p.length;
            return f;
          });
    const scene = {
      key: s.key,
      text: s.text,
      start: acc,
      voFrames,
      frames,
      sentences: parts.map((p, i) => ({ text: p, frame: acc + starts[i] })),
    };
    acc += frames;
    return scene;
  });
  // With captions off, ExplainerVideo moves the picture down by half the caption band.
  const stageTop = captions === false ? (HEIGHT - STAGE_HEIGHT) / 2 : 0;
  return { id, scenes: list, totalFrames: acc, captions: captions !== false, stageTop };
}

/** Absolute frame at which `phrase` is spoken in `scene` (plus `after` frames), like phraseAt(). */
export function phraseFrame(timeline, sceneKey, phrase, after = 0) {
  const s = timeline.scenes.find((x) => x.key === sceneKey);
  if (!s) throw new Error(`no scene "${sceneKey}" in ${timeline.id}`);
  const i = phrase ? s.text.indexOf(phrase) : 0;
  if (i < 0) throw new Error(`${sceneKey}: phrase not in voiceover: ${phrase}`);
  return Math.min(timeline.totalFrames - 1, s.start + LEAD + Math.round((i / s.text.length) * s.voFrames) + after);
}

export const seconds = (frame) => (frame / FPS).toFixed(1);
