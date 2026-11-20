/** `text` typed out between frames `start` and `end` (evenly, character by character). */
export const typedBetween = (text: string, f: number, start: number, end: number) =>
  text.slice(0, Math.round(text.length * Math.max(0, Math.min(1, (f - start) / Math.max(1, end - start)))));

/** Several lines typed out one after another between `start` and `end`. */
export const typedLines = (lines: string[], f: number, start: number, end: number) =>
  typedBetween(lines.join("\n"), f, start, end).split("\n");

/** Frames to type `text` at `cps` characters a second (30 fps) - for a natural typing speed. */
export const typingFrames = (text: string, cps = 18) => Math.round((text.length / cps) * 30);
