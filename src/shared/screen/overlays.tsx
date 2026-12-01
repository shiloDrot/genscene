import React from "react";
import { fontFamily, lerp, pop, ramp, WIDTH } from "../theme";
import { CALLOUT, Rect } from "./palette";

/**
 * Mouse pointer moving through `path` (frame-keyed points, stage pixels),
 * eased between points, with a ripple at each frame in `clicks`. While `f`
 * is inside one of the `down` ranges ([press, release]) the button is held:
 * the pointer shrinks a little and a ring stays under it - use it for drags.
 */
export const Cursor: React.FC<{ f: number; path: { at: number; x: number; y: number }[]; clicks?: number[]; down?: [number, number][] }> = ({
  f,
  path,
  clicks = [],
  down = [],
}) => {
  if (!path.length) return null;
  let x = path[0].x;
  let y = path[0].y;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    if (f >= b.at) {
      x = b.x;
      y = b.y;
    } else if (f > a.at) {
      const t = ramp(f, a.at, b.at - a.at);
      x = lerp(a.x, b.x, t);
      y = lerp(a.y, b.y, t);
      break;
    } else break;
  }
  const opacity = ramp(f, path[0].at - 8, 8);
  const held = Math.max(0, ...down.map(([a, b]) => Math.min(ramp(f, a, 4), 1 - ramp(f, b, 4))));
  return (
    <>
      {held > 0 && (
        <div style={{ position: "absolute", left: x - 22, top: y - 22, width: 44, height: 44, borderRadius: 99, border: `3px solid ${CALLOUT}`, opacity: held * opacity }} />
      )}
      {clicks.map((c) => {
        const t = (f - c) / 14;
        if (t < 0 || t > 1) return null;
        return (
          <div
            key={c}
            style={{ position: "absolute", left: x - 30 * t, top: y - 30 * t, width: 60 * t, height: 60 * t, borderRadius: 99, border: `3px solid ${CALLOUT}`, opacity: 1 - t }}
          />
        );
      })}
      <svg data-check="cursor" width={34} height={40} viewBox="0 0 17 20" style={{ position: "absolute", left: x - 3, top: y - 2, opacity, transform: `scale(${1 - 0.12 * held})`, transformOrigin: "3px 2px", filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.5))" }}>
        <path d="M1 1 L1 16 L5 12.5 L8 19 L10.5 18 L7.6 11.6 L13 11.6 Z" fill="#fff" stroke="#000" strokeWidth={1.1} strokeLinejoin="round" />
      </svg>
    </>
  );
};

/**
 * A yellow ring around `rect` with an optional label pill, shown between
 * frames `at` and `until`. `ring={false}` draws the label alone. A centred
 * label is kept inside the frame.
 */
export const Callout: React.FC<{
  f: number;
  at: number;
  until?: number;
  rect: Rect;
  label?: string;
  side?: "above" | "below" | "left" | "right";
  ring?: boolean;
}> = ({ f, at, until = Infinity, rect, label, side = "below", ring = true }) => {
  const o = Math.min(ramp(f, at, 8), 1 - ramp(f, until, 8));
  if (o <= 0) return null;
  const s = pop(f, at);
  const pad = 8;
  // Width estimate of the bold 26px pill (~15px a character plus padding).
  const half = label ? (label.length * 15 + 36) / 2 : 0;
  const cx = Math.min(Math.max(rect.x + rect.w / 2, 16 + half), WIDTH - 16 - half);
  const lx = side === "left" ? rect.x - pad - 16 : side === "right" ? rect.x + rect.w + pad + 16 : cx;
  const ly = side === "above" ? rect.y - pad - 60 : side === "below" ? rect.y + rect.h + pad + 14 : rect.y + rect.h / 2 - 24;
  return (
    <>
      {ring && (
        <div
          data-check="ring"
          style={{
            position: "absolute",
            left: rect.x - pad,
            top: rect.y - pad,
            width: rect.w + pad * 2,
            height: rect.h + pad * 2,
            borderRadius: 10,
            border: `4px solid ${CALLOUT}`,
            boxSizing: "border-box",
            opacity: o,
          }}
        />
      )}
      {label && (
        <div
          data-check="callout"
          style={{
            position: "absolute",
            left: lx,
            top: ly,
            transform: `translateX(${side === "left" ? "-100%" : side === "right" ? "0" : "-50%"}) scale(${s})`,
            opacity: o,
            background: CALLOUT,
            color: "#1f2328",
            fontFamily,
            fontWeight: 700,
            fontSize: 26,
            padding: "8px 18px",
            borderRadius: 999,
            whiteSpace: "nowrap",
            boxShadow: "0 6px 18px rgba(0,0,0,0.25)",
          }}
        >
          {label}
        </div>
      )}
    </>
  );
};
