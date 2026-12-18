import React from "react";
import { Img, staticFile } from "../../engine";
import { Rect } from "./palette";

/**
 * A real screenshot (a PNG/JPG you put under public/) placed at `rect`.
 * Wrap it in a <Window> for a frame, and use Callout / Cursor / Camera on top
 * exactly as with a drawn screen - their coordinates are stage pixels, so
 * work out positions from `rect` and the image's own size:
 *
 *   const at = (px: number, py: number) => ({ x: rect.x + px * (rect.w / IMG_W), y: rect.y + py * (rect.h / IMG_H) });
 *
 * Prefer a drawn screen when the picture has to change (typing, new rows,
 * test results) - a screenshot is for a screen that stays still.
 */
export const Screenshot: React.FC<{ src: string; rect: Rect; fit?: "cover" | "contain"; style?: React.CSSProperties }> = ({
  src,
  rect,
  fit = "cover",
  style,
}) => (
  <Img
    src={staticFile(src)}
    style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.w, height: rect.h, objectFit: fit, objectPosition: "top left", ...style }}
  />
);

/**
 * A tall full-page capture (a README, a long page) seen through `rect`,
 * scrolled down by `scrollY` page CSS px - get it from `pageScroll()` and
 * give the same value to `placeCapture(meta, rect, scrollY)` for callouts.
 */
export const ScrollingScreenshot: React.FC<{ src: string; meta: { width: number; height: number }; rect: Rect; scrollY?: number; style?: React.CSSProperties }> = ({
  src,
  meta,
  rect,
  scrollY = 0,
  style,
}) => {
  const k = Math.max(rect.w / meta.width, rect.h / meta.height);
  return (
    <div data-check="scroll" style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.w, height: rect.h, overflow: "hidden", ...style }}>
      <Img src={staticFile(src)} style={{ position: "absolute", left: 0, top: -scrollY * k, width: meta.width * k, height: meta.height * k }} />
    </div>
  );
};
