import { lerp, ramp } from "../theme";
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
 *
 * For a tall page drawn with <ScrollingScreenshot>, pass the same `scrollY`
 * (page px, from `pageScroll`) so marks move with the page.
 */
export const placeCapture = (meta: CaptureMeta, rect: Rect, scrollY = 0) => {
  const k = Math.max(rect.w / meta.width, rect.h / meta.height);
  const point = (px: number, py: number) => ({ x: rect.x + px * k, y: rect.y + (py - scrollY) * k });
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

/** Where a tall page scrolls: from frame `at`, glide so `to` (a mark's name, or a page y in CSS px) sits at the top. */
export type ScrollStop = { at: number; to: string | number; dur?: number };

/**
 * How far a full-page capture drawn in `rect` is scrolled at frame `f`, in
 * page CSS px: 0 at the start, then each stop in turn eases the page until
 * its mark is `margin` px below the top of `rect` (never past the page's end).
 * Time the stops with phraseAt(), and pass the result to both
 * <ScrollingScreenshot scrollY> and placeCapture(meta, rect, scrollY):
 *
 *   const y = pageScroll(meta, AREA, f, [{ at: P("install it"), to: "install" }]);
 *   const page = placeCapture(meta, AREA, y);
 */
export const pageScroll = (meta: CaptureMeta, rect: Rect, f: number, stops: ScrollStop[], { margin = 24, dur = 36 } = {}) => {
  const k = Math.max(rect.w / meta.width, rect.h / meta.height);
  const end = Math.max(0, meta.height - rect.h / k);
  const target = (to: string | number) => {
    let y = to;
    if (typeof to === "string") {
      const r = meta.marks[to];
      if (!r) throw new Error(`capture has no mark "${to}" - add it to captures.json and re-run npm run capture`);
      y = r.y - margin;
    }
    return Math.min(end, Math.max(0, y as number));
  };
  let y = 0;
  for (const s of [...stops].sort((a, b) => a.at - b.at)) y = lerp(y, target(s.to), ramp(f, s.at, s.dur ?? dur));
  return y;
};
