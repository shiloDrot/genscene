import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/heebo/hebrew-400.css";
import "@fontsource/heebo/hebrew-600.css";
import "@fontsource/heebo/hebrew-700.css";
import { Easing, interpolate, spring } from "../engine";

// The palette lives in colors.ts (no CSS imports, so the dashboard can use it too).
import { C } from "./colors";
export { C };

// Inter, with Heebo for Hebrew letters (Inter has none; only Heebo's Hebrew
// subset is loaded, so Latin text stays Inter). Both SIL Open Font License,
// bundled through @fontsource - no network at render time.
export const fontFamily = "Inter, Heebo, sans-serif";

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
// Bottom band reserved for burned-in captions.
export const STAGE_HEIGHT = 900;

// Frames of silence before / after each scene's voiceover.
export const LEAD = 6;
export const TAIL = 14;

const ease = Easing.bezier(0.45, 0, 0.55, 1);

/** 0 -> 1 between `start` and `start + dur` frames, eased, clamped. A non-finite `start` means "never". */
export const ramp = (frame: number, start: number, dur = 12) =>
  !Number.isFinite(start) ? 0 : interpolate(frame, [start, start + dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

/** Soft, non-bouncy entrance. */
export const pop = (frame: number, start: number) =>
  !Number.isFinite(start) ? 0 : spring({ frame: frame - start, fps: FPS, config: { damping: 200, stiffness: 120 } });

/** Languages written right to left (a video's `lang` in voiceover.json). */
export const isRtl = (lang?: string) => !!lang && ["he", "ar", "fa", "ur", "yi"].includes(lang.split("-")[0]);

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Sentence split used for both captions and animation beats. Unicode sentence
 * rules: keeps a last sentence with no full stop, and doesn't split "2.5" or
 * "e.g. the". Must match sentences() in scripts/lib/timing.mjs.
 */
const sentenceSegmenter = new Intl.Segmenter("en", { granularity: "sentence" });
export const sentences = (text: string) => {
  const parts = [...sentenceSegmenter.segment(text)].map((s) => s.segment.trim()).filter(Boolean);
  return parts.length ? parts : [text];
};

/** Estimated frame at which `phrase` is spoken within a scene (same character-count estimate as `beats`). */
export const phraseAt = (text: string, phrase: string, voFrames: number) => {
  const i = text.indexOf(phrase);
  if (i < 0) throw new Error(`phrase not in voiceover: ${phrase}`);
  return LEAD + Math.round((i / text.length) * voFrames);
};

/**
 * Start frame of each sentence within a scene, estimated from character
 * counts - good enough to sync visuals to any TTS voice without word timings.
 */
export const beats = (text: string, voFrames: number) => {
  const parts = sentences(text);
  const total = parts.reduce((n, s) => n + s.length, 0);
  let acc = 0;
  return parts.map((s) => {
    const start = LEAD + Math.round((acc / total) * voFrames);
    acc += s.length;
    return start;
  });
};
