import React from "react";
import { AbsoluteFill } from "../../engine";
import { lerp, ramp, STAGE_HEIGHT, WIDTH } from "../theme";
import { Rect } from "./palette";

export type Shot = { at: number; rect?: Rect; dur?: number; margin?: number };

const view = (s?: Shot) => {
  if (!s?.rect) return { z: 1, cx: WIDTH / 2, cy: STAGE_HEIGHT / 2 };
  const m = s.margin ?? 60;
  const z = Math.max(1, Math.min(WIDTH / (s.rect.w + 2 * m), STAGE_HEIGHT / (s.rect.h + 2 * m)));
  return { z, cx: s.rect.x + s.rect.w / 2, cy: s.rect.y + s.rect.h / 2 };
};

/**
 * Zooms the stage onto a rect and back. `shots` are frame-keyed: from each
 * shot's `at`, the view eases over `dur` frames (default 20) to fill the
 * stage with `rect` (plus `margin`), or back to the full stage when `rect` is
 * left out. Put the screen AND its overlays (Callout, Cursor) inside, so
 * they zoom together. The view never shows past the stage edges.
 */
export const Camera: React.FC<{ f: number; shots: Shot[]; children: React.ReactNode }> = ({ f, shots, children }) => {
  let cur = view(undefined);
  for (const s of shots) {
    if (f < s.at) break;
    const next = view(s);
    const t = ramp(f, s.at, s.dur ?? 20);
    cur = { z: lerp(cur.z, next.z, t), cx: lerp(cur.cx, next.cx, t), cy: lerp(cur.cy, next.cy, t) };
  }
  const halfW = WIDTH / 2 / cur.z;
  const halfH = STAGE_HEIGHT / 2 / cur.z;
  const cx = Math.min(Math.max(cur.cx, halfW), WIDTH - halfW);
  const cy = Math.min(Math.max(cur.cy, halfH), STAGE_HEIGHT - halfH);
  return (
    <AbsoluteFill style={{ height: STAGE_HEIGHT, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          height: STAGE_HEIGHT,
          transformOrigin: "0 0",
          transform: `translate(${WIDTH / 2 - cx * cur.z}px, ${STAGE_HEIGHT / 2 - cy * cur.z}px) scale(${cur.z})`,
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
