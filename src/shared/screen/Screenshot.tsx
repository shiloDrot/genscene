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
