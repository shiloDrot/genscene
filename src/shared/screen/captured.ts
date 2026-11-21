import { Rect } from "./palette";

/** What scripts/capture.mjs writes next to each screenshot. */
export type CaptureMeta = { url: string; width: number; height: number; marks: Record<string, Rect> };

/**
 * Maps a captured page onto the stage. `rect` is where the <Screenshot> is
 * drawn (with the default fit="cover", anchored top-left). Returns helpers
 * that turn page CSS pixels into stage pixels:
 *
 *   const shot = placeCapture(meta, area);
 *   <Callout rect={shot.mark("searchBox")} ... />
 *   <Cursor path={[{ at, ...shot.markCenter("cta") }]} ... />
 *   <Camera shots={[{ at, rect: shot.mark("nav") }]}> ... </Camera>
 */
export const placeCapture = (meta: CaptureMeta, rect: Rect) => {
  const k = Math.max(rect.w / meta.width, rect.h / meta.height);
  const point = (px: number, py: number) => ({ x: rect.x + px * k, y: rect.y + py * k });
  const box = (r: Rect): Rect => ({ ...point(r.x, r.y), w: r.w * k, h: r.h * k });
  const mark = (name: string): Rect => {
    const r = meta.marks[name];
    if (!r) throw new Error(`capture has no mark "${name}" - add it to captures.json and re-run npm run capture`);
    return box(r);
  };
  const markCenter = (name: string) => {
    const r = mark(name);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  };
  return { scale: k, point, box, mark, markCenter };
};
